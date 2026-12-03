# ============================================================
#  局域网软件分享下载站 —— 应用镜像
#  构建：docker compose build   （或 docker build -t software-site:latest .）
#  全部依赖走国内镜像源，可用 --build-arg 覆盖为内网私有源
# ============================================================
FROM python:3.11-slim

ARG PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
ARG PIP_TRUSTED_HOST=pypi.tuna.tsinghua.edu.cn
ARG APT_MIRROR=mirrors.tuna.tsinghua.edu.cn

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_INDEX_URL=${PIP_INDEX_URL} \
    PIP_TRUSTED_HOST=${PIP_TRUSTED_HOST} \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TZ=Asia/Shanghai

# apt 换国内源（bookworm 为 deb822 格式，同时兼容老式 sources.list）
RUN set -eux; \
    if [ -f /etc/apt/sources.list.d/debian.sources ]; then \
        sed -i "s|deb.debian.org|${APT_MIRROR}|g; s|security.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list.d/debian.sources; \
    fi; \
    if [ -f /etc/apt/sources.list ]; then \
        sed -i "s|deb.debian.org|${APT_MIRROR}|g; s|security.debian.org|${APT_MIRROR}|g" /etc/apt/sources.list; \
    fi; \
    apt-get update; \
    apt-get install -y --no-install-recommends tzdata; \
    ln -sf /usr/share/zoneinfo/$TZ /etc/localtime; \
    echo $TZ > /etc/timezone; \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 先只拷依赖清单，充分利用构建缓存
COPY requirements.txt requirements-extra.txt ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-extra.txt

# 再拷源码（postgres 驱动 psycopg2 由 requirements-extra.txt 安装；vendor/ 下的 PyMySQL 仅供 SITE_DB_TYPE=mysql 时使用）
COPY *.py ./
COPY templates/ ./templates/
COPY static/ ./static/
COPY vendor/ ./vendor/

# 上传文件与 SQLite 库的持久化目录
RUN mkdir -p /var/lib/software-site/files && chmod -R a+rwX /var/lib/software-site

ENV SITE_DATA_DIR=/var/lib/software-site \
    SITE_UPLOAD_DIR=/var/lib/software-site/files \
    SITE_DB_TYPE=postgres \
    WEB_CONCURRENCY=4

EXPOSE 8000

# 健康检查打 /admin/login（不受维护模式影响，无 cookie 时恒返回 200），
# 避免维护模式下首页 503 把容器误判为不健康
HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=5 \
    CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/admin/login', timeout=4).status==200 else 1)"

CMD ["sh", "-c", "exec python -m uvicorn main:app --host 0.0.0.0 --port 8000 --workers ${WEB_CONCURRENCY}"]
