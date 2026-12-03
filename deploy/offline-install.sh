#!/bin/sh
# ============================================================
# 离线安装脚本（在【离线目标机】上运行，需已装 docker 与 compose 插件）
# 位置：解压 software_site-postgres.zip 后，在 software_site/ 目录内执行：
#   sh offline-install.sh
# 镜像 tar 包应与本目录平级（即 ../ 下）：
#   x86_64：software-site.tar、postgres-16-alpine.tar、nginx-1.27-alpine.tar
#   aarch64/arm64：software-site-arm64.tar、postgres-16-alpine-arm64.tar、nginx-1.27-alpine-arm64.tar
# ============================================================
set -e
cd "$(dirname "$0")"

echo "==> 1/4 加载离线镜像"
case "$(uname -m)" in
    aarch64|arm64) suffix=-arm64 ;;
    *) suffix= ;;
esac
loaded=0
for tar in ../software-site$suffix.tar ../postgres-16-alpine$suffix.tar ../nginx-1.27-alpine$suffix.tar; do
    if [ -f "$tar" ]; then
        echo "    加载 $tar"
        docker load -i "$tar"
        loaded=$((loaded + 1))
    else
        echo "    跳过（不存在）：$tar"
    fi
done
[ "$loaded" -eq 3 ] || { echo "错误：镜像 tar 不完整，请把三个 .tar 放到本目录的上一级"; exit 1; }

echo "==> 2/4 准备配置与数据目录"
if [ ! -f .env ]; then
    cp .env.example .env
    # 生成随机会话密钥，避免使用默认 change-me-in-production
    if command -v openssl >/dev/null 2>&1; then
        secret=$(openssl rand -hex 32)
        sed -i "s/^SITE_SECRET_KEY=.*/SITE_SECRET_KEY=$secret/" .env
        echo "    已生成随机 SITE_SECRET_KEY 写入 .env"
    fi
    echo "    已创建 .env（请按需修改密码、端口、目录）"
else
    echo "    .env 已存在，保持不动"
fi
mkdir -p docker-data/software docker-data/backup

echo "==> 3/4 启动服务"
docker compose up -d

echo "==> 4/4 等待健康检查"
i=0
while [ $i -lt 30 ]; do
    if docker inspect --format '{{.State.Health.Status}}' software-site-app 2>/dev/null | grep -q healthy; then
        break
    fi
    i=$((i + 1)); sleep 2
done

port=$(grep -E '^HTTP_PORT=' .env | cut -d= -f2)
port=${port:-18080}
echo
echo "部署完成："
echo "  前台：http://服务器IP:$port/"
echo "  后台：http://服务器IP:$port/admin/login  （默认 admin / admin123，请登录后尽快修改密码）"
echo "  大文件目录：把 GB 级安装包放进 $(pwd)/docker-data/software/，后台填路径 /srv/software/文件名"
