#!/usr/bin/env bash
# ============================================================
# 离线部署包打包脚本（在【能联网的构建机】上运行）
# 产出目录 software-site_docker_postgres-x86/：
#   software-site.tar          应用镜像
#   postgres-16-alpine.tar     数据库镜像（含 backup 服务）
#   nginx-1.27-alpine.tar      反向代理镜像
#   software_site-postgres.zip 源码 + compose + 离线安装脚本
# 将整个目录拷贝到离线机器后，解压 zip 并运行其中的
# offline-install.sh 即可完成部署。
# ============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

OUT=software-site_docker_postgres-x86
ZIP_NAME=software_site-postgres.zip
STAGE=.offline-stage/software_site

echo "==> 1/4 构建应用镜像"
docker compose build app

echo "==> 2/4 确认基础镜像存在（缺失则拉取）"
docker image inspect postgres:16-alpine >/dev/null 2>&1 || docker pull postgres:16-alpine
docker image inspect nginx:1.27-alpine   >/dev/null 2>&1 || docker pull nginx:1.27-alpine

echo "==> 3/4 导出镜像 tar 到 $OUT/"
mkdir -p "$OUT"
docker save -o "$OUT/software-site.tar"       software-site:latest
docker save -o "$OUT/postgres-16-alpine.tar"  postgres:16-alpine
docker save -o "$OUT/nginx-1.27-alpine.tar"   nginx:1.27-alpine

echo "==> 4/4 打包源码与部署文件为 $OUT/$ZIP_NAME"
rm -rf .offline-stage
mkdir -p "$STAGE"
cp -a *.py requirements.txt requirements-extra.txt docker-compose.yml Dockerfile .dockerignore .env.example README.md "$STAGE/"
cp -a templates static vendor deploy "$STAGE/"
# 离线 Python 依赖（宿主机直装/交叉架构时使用）一并带上
[ -d wheels ] && cp -a wheels "$STAGE/"
# 说明文档（kylin 安装参考）存在则一并带上
for f in *.md; do [ "$f" = "README.md" ] || cp -a "$f" "$STAGE/" 2>/dev/null || true; done
# 离线安装脚本放在 zip 根目录，目标机上直接运行它
cp -a deploy/offline-install.sh "$STAGE/"

(cd .offline-stage && rm -f "../$OUT/$ZIP_NAME" && zip -qr "../$OUT/$ZIP_NAME" software_site)
rm -rf .offline-stage

echo
echo "完成。交付目录：$OUT/"
ls -lh "$OUT/"
echo
echo "拷贝整个 $OUT/ 目录到离线机器后："
echo "  unzip $ZIP_NAME && cd software_site && sh offline-install.sh"
