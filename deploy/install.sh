#!/bin/bash
# 局域网软件分享站 一键离线安装脚本（银河麒麟 V10 / Debian 系）
# 前提：目标机已配置离线系统源（可 apt install mysql-server-8.0、nginx）
# 用法: sudo bash install.sh
set -e

APP_DIR=/opt/software-site
DATA_DIR=/var/lib/software-site
ENV_DIR=/etc/software-site
ENV_FILE=$ENV_DIR/site.env
SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"

[ "$(id -u)" -ne 0 ] && { echo "请使用 root 或 sudo 运行"; exit 1; }

echo "==> 1/8 安装系统软件包（nginx + 数据库，走离线系统源）"
export DEBIAN_FRONTEND=noninteractive
apt-get install -y nginx
DB_KIND=""
if dpkg -s mysql-server-8.0 >/dev/null 2>&1; then
    DB_KIND=mysql
elif dpkg -s mariadb-server >/dev/null 2>&1 || dpkg -s mariadb-server-10.3 >/dev/null 2>&1; then
    DB_KIND=mariadb   # 已装 MariaDB 则直接复用（SQL 完全兼容），避免与 MySQL 冲突
else
    apt-get install -y mysql-server-8.0
    DB_KIND=mysql
fi
echo "    数据库服务: $DB_KIND"

echo "==> 2/8 启动数据库服务"
systemctl enable mysql 2>/dev/null || systemctl enable mariadb 2>/dev/null || true
systemctl start mysql 2>/dev/null || systemctl start mariadb 2>/dev/null || service mysql start
# 大并发调优：提高连接数上限（不影响已有数据库的数据）
mkdir -p /etc/mysql/conf.d
cat > /etc/mysql/conf.d/software-site.cnf <<'CNF'
[mysqld]
max_connections = 500
CNF
systemctl restart mysql 2>/dev/null || systemctl restart mariadb 2>/dev/null || service mysql restart

echo "==> 3/8 探测 Python 解释器（需已装 fastapi/uvicorn/jinja2/markdown）"
PYTHON_BIN=""
for cand in $(command -v python3) /usr/local/bin/python3 /usr/bin/python3 \
            /root/.pyenv/shims/python3 /home/*/.pyenv/shims/python3; do
    [ -x "$cand" ] || continue
    if "$cand" -c "import fastapi, uvicorn, jinja2, markdown" 2>/dev/null; then
        PYTHON_BIN="$cand"; break
    fi
done
if [ -z "$PYTHON_BIN" ]; then
    echo "未找到安装了 fastapi/uvicorn/jinja2/markdown 的 Python 解释器。"
    echo "请参考 README『离线安装 Python 依赖』一节准备后重跑本脚本。"
    exit 1
fi
echo "    使用解释器: $PYTHON_BIN ($("$PYTHON_BIN" --version 2>&1))"

echo "==> 4/8 创建数据库与专用账号"
DB_PASS="$("$PYTHON_BIN" -c 'import secrets;print(secrets.token_urlsafe(12))')"
SECRET="$("$PYTHON_BIN" -c 'import secrets;print(secrets.token_hex(32))')"
# MySQL 8.0 默认认证插件是 caching_sha2_password，pymysql 走它需要额外安装 cryptography；
# 本项目只 vendor 了纯 Python 的 pymysql，所以显式指定 mysql_native_password（MariaDB 本身就是该插件）
if [ "$DB_KIND" = mysql ]; then
    AUTH_CLAUSE="IDENTIFIED WITH mysql_native_password BY '$DB_PASS'"
else
    AUTH_CLAUSE="IDENTIFIED BY '$DB_PASS'"
fi
mysql -u root <<SQL
CREATE DATABASE IF NOT EXISTS software_site CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
DROP USER IF EXISTS ''@'localhost';
DROP USER IF EXISTS ''@'$(hostname)';
CREATE USER IF NOT EXISTS 'sitesvc'@'localhost' $AUTH_CLAUSE;
CREATE USER IF NOT EXISTS 'sitesvc'@'127.0.0.1' $AUTH_CLAUSE;
ALTER USER 'sitesvc'@'localhost' $AUTH_CLAUSE;
ALTER USER 'sitesvc'@'127.0.0.1' $AUTH_CLAUSE;
GRANT ALL PRIVILEGES ON software_site.* TO 'sitesvc'@'localhost';
GRANT ALL PRIVILEGES ON software_site.* TO 'sitesvc'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
echo "    数据库 software_site / 账号 sitesvc 就绪"

echo "==> 5/8 部署程序与配置文件"
mkdir -p "$APP_DIR" "$DATA_DIR/files" "$ENV_DIR" /var/lib/software-site/backup
cp -r "$SRC_DIR"/*.py "$SRC_DIR"/{templates,static,vendor} "$APP_DIR"/
cp "$SRC_DIR/deploy/software-site.service" /etc/systemd/system/
sed -i "s|__PYTHON__|$PYTHON_BIN|" /etc/systemd/system/software-site.service
WORKERS="$(nproc)"
[ "$WORKERS" -lt 2 ] && WORKERS=2
[ "$WORKERS" -gt 8 ] && WORKERS=8
cat > "$ENV_FILE" <<ENV
SITE_DB_TYPE=mysql
SITE_MYSQL_HOST=127.0.0.1
SITE_MYSQL_PORT=3306
SITE_MYSQL_USER=sitesvc
SITE_MYSQL_PASSWORD=$DB_PASS
SITE_MYSQL_DB=software_site
SITE_DATA_DIR=$DATA_DIR
SITE_UPLOAD_DIR=$DATA_DIR/files
SITE_SECRET_KEY=$SECRET
SITE_NAME=软件分享中心
SITE_MAX_UPLOAD_MB=2048
WEB_CONCURRENCY=$WORKERS
ENV
chmod 600 "$ENV_FILE"
# mysqldump 备份凭据（仅本库权限）
cat > "$ENV_DIR/mysql-backup.cnf" <<BK
[client]
user=sitesvc
password=$DB_PASS
host=127.0.0.1
BK
chmod 600 "$ENV_DIR/mysql-backup.cnf"
echo "    环境文件: $ENV_FILE（并发进程数 WEB_CONCURRENCY=$WORKERS）"

echo "==> 6/8 配置 nginx"
if [ -d /etc/nginx/conf.d ]; then
    cp "$SRC_DIR/deploy/software-site.nginx.conf" /etc/nginx/conf.d/software-site.conf
elif [ -d /etc/nginx/sites-enabled ]; then
    cp "$SRC_DIR/deploy/software-site.nginx.conf" /etc/nginx/sites-available/software-site
    ln -sf /etc/nginx/sites-available/software-site /etc/nginx/sites-enabled/software-site
fi
[ -f /etc/nginx/sites-enabled/default ] && rm -f /etc/nginx/sites-enabled/default
nginx -t

echo "==> 7/8 防火墙放行 80 端口 + 启动服务"
if command -v ufw >/dev/null 2>&1; then ufw allow 80/tcp || true; fi
if command -v firewall-cmd >/dev/null 2>&1; then
    firewall-cmd --permanent --add-port=80/tcp || true
    firewall-cmd --reload || true
fi
systemctl daemon-reload
systemctl enable --now software-site
systemctl restart nginx

echo "==> 8/8 配置数据库每日备份 (cron, 保留7天)"
CRON_LINE="0 3 * * * mysqldump --defaults-file=$ENV_DIR/mysql-backup.cnf software_site | gzip > $DATA_DIR/backup/site-\$(date +\\%F).sql.gz && find $DATA_DIR/backup -name 'site-*.sql.gz' -mtime +7 -delete"
( crontab -l 2>/dev/null | grep -v 'software_site' ; echo "$CRON_LINE" ) | crontab -

echo
echo "安装完成！"
echo "  访问地址: http://<本机IP>/"
echo "  管理后台: http://<本机IP>/admin  默认账号 admin / admin123（登录后请立即修改密码）"
echo "  数据库:   $DB_KIND -> software_site（账号 sitesvc，密码见 $ENV_FILE）"
echo "  程序目录: $APP_DIR   数据目录: $DATA_DIR   备份: $DATA_DIR/backup"
