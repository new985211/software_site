# 局域网软件分享下载站

面向公司内网离线环境的软件分享平台：员工无需注册即可浏览、搜索、下载软件；管理员通过后台添加软件（浏览器上传或填写服务器路径）、查看下载量与下载者 IP。

技术栈：FastAPI + Jinja2 + PostgreSQL/MySQL/SQLite 三后端（同一套 SQL，环境变量切换）+ 原生 CSS/JS（零外部 CDN 依赖，完全离线可用），nginx 反向代理直出大文件。Docker Compose 一键部署默认使用 PostgreSQL 16（`postgres:16-alpine`）；本地试用可用 SQLite 零配置起步；裸机环境支持 MySQL 8.0 / MariaDB。

## 功能

**访客端（无需注册）**
- 首页按"板块"分区展示软件卡片，支持板块筛选、标签筛选、关键字搜索
- 卡片带置顶"顶"标与推荐"荐"角标；置顶软件排在板块最前
- 软件详情页：Markdown 使用说明、版本、大小、浏览/下载次数、多个软件包分别下载
- 一键下载（nginx 直出，支持 Range 断点续传）
- 用户留言：填写昵称+内容 → 弹窗输入图形验证码 → 提交后进入待审核，管理员通过后才对所有人可见
- 图片素材：按板块轮播图片，支持循环播放、随机播放、单张查看、全屏滚动；每个板块可配一首背景音乐，切换板块自动换源
- 音乐：按分类在线播放，支持列表循环、随机播放、单曲播放与上一首/下一首，可下载到本地
- 电子书：按分类在线阅读 PDF 与 EPUB（EPUB 内置目录与章节阅读器），可下载到本地
- 留言板：访客可留言或提交软件需求（图形验证码），管理员审核通过后公开展示并显示回复
- 展示风格：软件、文章、电子书、网址导航支持卡片式与列表式两种呈现，由管理员在后台统一切换

**管理端（/admin）**
- 统计看板：总下载量、今日下载、上架软件数、独立 IP 数、待审评论数、近 7 日下载趋势图、下载排行 TOP10、搜索热词、最近下载
- 软件管理：一个软件可挂**多个软件包**（每个包单独填备注标签，三选一：浏览器上传文件、填服务器绝对路径、或填外部下载链接）；上传支持 exe/msi/zip/7z/rar/iso/apk 等安装压缩格式及 pdf/mhtml/doc 等文档格式；编辑时可改包名/备注/标签、删包、加包；支持置顶、推荐、上架/下架、删除、导出 CSV
- 板块管理：新增/改名/换图标/换主题色/上下移排序/整块隐藏
- 网址导航：hao123 式分类板块——后台可自建/改名/排序/显隐/删除板块（如常用搜索、内部系统、开发工具），把网址归入对应板块，板块内可排序、可跨板块移动；前台按板块分区卡片展示，访客点击网站名称即新标签页跳转；网址支持内网 http 地址，可省略协议头（如 10.0.0.5:8080/oa 自动按 http:// 处理）
- 评论审核：待审核、已通过、已驳回三个分页，一键通过/驳回/删除
- 下载控制：按 IP 限制下载并发（默认 8），超限连接自动限速而非断开；单 IP 例外规则；当前活跃下载面板可一键限速/拉黑；nginx 另有每 IP 16 连接硬兜底
- 技术文章：Markdown 图文/视频（粘贴、拖拽、Typora 自动传图）；可直接导入浏览器另存的 HTML/MHTML 文档自动解析图文（懒加载外链图服务端自动补抓），一次选多个文件自动合成"合集"文章（子篇章 + 目录锚点导航）；文章可挂附件（PDF/Office/压缩包/电子书等浏览器上传，或填网页链接）；交互式单文件 HTML 工具以沙箱 iframe 运行并提供离线下载
- 站点设置：首页横幅主副标题、顶部公告条、页脚文字与联系方式、评论开关、维护模式（开启后访客只看到维护页，管理员仍可进后台）
- IP 黑名单：封禁后该 IP 不能下载、不能评论；以 `.` 结尾即按网段前缀封禁（如 `192.168.10.`）
- 下载日志：按软件/IP/日期筛选、分页、显示具体下载的是哪个包、导出 CSV
- 操作审计：记录登录、软件与板块增删改、评论审核、站点设置、IP 封禁等操作（含操作人、来源 IP、时间）
- 多管理员：通过命令行工具 `manage.py` 增删管理员账号
- 音乐管理：音乐分类与曲目 CRUD，按分类上传音乐（mp3/wav/ogg/m4a/aac/flac），支持单个上传与多文件批量上传（标题自动取文件名），以及排序、上下架、试听与删除
- 电子书管理：电子书分类与书目 CRUD，上传 PDF / EPUB，支持排序、上下架、在线阅读入口与删除
- 留言板管理：查看访客留言与软件需求、后台回复、审核通过/驳回/删除，通过后前台公开展示
- 图片素材背景音乐：在分类行直接上传/替换/移除背景音乐，删除分类时一并清理音频文件
- 显示风格：站点设置中统一设置客户端“卡片式 / 列表式”，保存后全站访客立即生效

## 部署方式一：Docker Compose（推荐：app + nginx + PostgreSQL 16 + 每日备份）

不想动宿主机、或希望整套服务可整体搬迁时用它。四个容器：`app`（FastAPI，4 worker）、`nginx`（入口 + 大文件直出）、`postgres`（PostgreSQL 16，`postgres:16-alpine` 镜像）、`backup`（每日 `pg_dump`）。

```bash
cp .env.example .env        # 改密码与 SITE_SECRET_KEY（openssl rand -hex 32）
docker compose up -d --build
```

访问 `http://<服务器IP>:18080/`，后台 `/admin/login`（`admin` / `admin123`）。

首次启动时 app 的多个 worker 会并发初始化表结构与种子数据（默认管理员、6 个默认板块、站点设置），建表已用 PostgreSQL 咨询锁串行化，重复启动幂等。

相关文件：

| 文件 | 作用 |
|---|---|
| `Dockerfile` | 应用镜像；apt 与 pip 均走清华源，可用 `--build-arg PIP_INDEX_URL=... APT_MIRROR=...` 换成内网私有源 |
| `docker-compose.yml` | 四服务编排、PostgreSQL 健康检查、启动依赖顺序、数据卷 |
| `deploy/nginx-docker.conf` | 容器内 nginx 站点配置（docker DNS 动态解析 `app:8000`，app 容器重建后无需重启 nginx） |
| `deploy/docker-backup.sh` | pg_dump 备份循环脚本，按 `BACKUP_KEEP_DAYS` 滚动保留 |
| `.env.example` | 全部可调参数（端口、数据库密码、大文件目录、备份目录） |

镜像来源：`python:3.11-slim`、`nginx:1.27-alpine`、`postgres:16-alpine` 通过 `/etc/docker/daemon.json` 里的国内 registry mirror 拉取；PostgreSQL 驱动为 `psycopg2-binary`（自带 libpq，镜像内不必安装 postgresql-client）。

### 离线镜像包

`software-site_docker_postgres-x86/` 目录已导出三份镜像（x86_64）。目标机完全离线时先载入再启动：

```bash
docker load -i software-site_docker_postgres-x86/postgres-16-alpine.tar
docker load -i software-site_docker_postgres-x86/nginx-1.27-alpine.tar
docker load -i software-site_docker_postgres-x86/software-site.tar
docker compose up -d
```

> arm64（飞腾/鲲鹏）、mips64/loongarch（龙芯）不能混用 x86 镜像，需在同架构机器上重新 `docker save`。

**GB 级大文件怎么放**：宿主机目录由 `SOFTWARE_DIR` 指定（默认 `./docker-data/software`），会以**相同路径** `/srv/software` 只读挂进 app 与 nginx 两个容器（路径必须一致，否则 `X-Accel-Redirect` 直出找不到文件）。后台添加软件时填容器内路径，例如 `/srv/software/KylinV10.iso`。往宿主机该目录丢文件即可，无需重启。

常用运维：

```bash
docker compose ps                       # 状态（healthy 才算正常）
docker compose logs -f app              # 应用日志
docker compose restart app              # 改了 .env 后重启
docker compose exec app python manage.py add-admin 张三 zhangsan123   # 容器内加管理员
docker compose exec postgres psql -U sitesvc -d software_site          # 进库排查
docker compose down                     # 停止（数据卷保留，下次 up 数据还在）
docker compose down -v                  # 停止并【删除数据库与上传文件】，谨慎
```

PostgreSQL 还把 5432 以 `127.0.0.1:${PG_HOST_PORT:-15432}` 映射到宿主机回环地址，可用客户端工具连库排查（不需要可删掉 compose 中 ports 段）。

数据持久化：PostgreSQL 数据在命名卷 `software-site_pgdata`，浏览器上传的文件在 `software-site_sitedata`，备份落在宿主机 `./docker-data/backup/`（`BACKUP_DIR` 可改）。实测 `down` + `up` 后软件、评论、下载日志、站点设置与上传文件全部原样保留。

恢复备份：

```bash
gunzip -c docker-data/backup/site-YYYY-MM-DD_HHMMSS.sql.gz | \
  docker compose exec -T postgres psql -U sitesvc -d software_site
```

改端口 / 上传上限：编辑 `.env` 的 `HTTP_PORT`、`SITE_MAX_UPLOAD_MB`，同时把 `deploy/nginx-docker.conf` 的 `client_max_body_size` 改成一致，然后 `docker compose up -d`。

### 高并发设计要点

| 层 | 措施 |
|---|---|
| nginx | 入口；静态资源直接由 nginx 返回；软件大文件经 `X-Accel-Redirect` 由 nginx 直出（支持 Range 断点续传），Python 进程只处理页面与计数，不被大文件传输占用 |
| 应用 | uvicorn 多进程（`WEB_CONCURRENCY`，默认 4），无状态设计，进程数可随机器配置横向加大 |
| 数据库 | Docker 部署用 PostgreSQL 16：下载日志表对 software_id、client_ip、downloaded_at 建索引；`max_connections=500`、`shared_buffers=128MB`；每次请求独立短连接，无锁竞争。裸机部署同样支持 MySQL 8.0 / InnoDB 与 SQLite(WAL) |
| 实测 | Docker Compose（PostgreSQL 16 + 4 worker + nginx 直出）：40 并发下载全部成功，文件计数 / 软件计数 / 日志条数三者增量精确一致（41/41/41）；空数据卷首启 4 worker 并发建表零冲突；`pg_dump` 产物可在空库完整恢复（13 张表、数据、自增序列齐全）。历史验证：MySQL 8.0 50/100/120 并发、SQLite(WAL) 100 并发同样零丢失、计数一致 |

若并发继续上涨（数千用户），优先顺序：加 `WEB_CONCURRENCY` → 数据库独立机器（改 `SITE_PG_HOST`）→ nginx 加缓存。

### SQLite / MySQL / PostgreSQL 如何选择

- `SITE_DB_TYPE=postgres`：**容器化部署默认**，无需宿主机装数据库，适合绝大多数内网部署
- `SITE_DB_TYPE=sqlite`（本地裸跑默认）：零依赖、单文件，适合部门级（几十人）；已启用 WAL 模式，实测 50 并发无压力
- `SITE_DB_TYPE=mysql`：裸机 install.sh 使用，需宿主机已有 MySQL 8.0 / MariaDB
- 三者表结构等价、代码同一套；切换需改环境变量**并迁移数据**（小库可重新录入，或用 CSV 导出下载日志后导入）

## 版本升级（保留已有软件数据）

适用：旧版本已经部署并有在用数据（软件、评论、下载记录、账号等），升级到带「技术文章 + 图片/视频上传」的新版本。整套流程不需要手工改数据库，停机时间约 1～2 分钟。

### 升级会动什么（务必先读）

- **数据库自动迁移**：新版本应用首次启动时自动执行（幂等，可重复执行）：新建 `article` 文章表、`article_part` 合集子篇章表、`article_attachment` 文章附件表、`nav_category` 网址导航分类板块表（`nav_link` 网址表增加 `category_id` 归属列）、给 `admin` 表增加 `upload_token` 列、`article.content_type` 列拓宽到 VARCHAR(16)（容纳 collection 等新形态）。旧表结构不动，已有的软件、板块、评论、下载日志、账号、站点设置全部原样保留，无需手工 SQL。
- **数据存放位置**：

| 数据 | 位置 | 升级时 |
|---|---|---|
| PostgreSQL 数据 | Docker 命名卷 `software-site_pgdata` | 随容器自动保留，与代码目录无关 |
| 浏览器上传的软件包、文章图片/视频 | Docker 命名卷 `software-site_sitedata`（容器内 `/var/lib/software-site`） | 同上，自动保留 |
| GB 级大文件目录 | 宿主机 `docker-data/software/`（bind mount） | **在代码目录里，换目录时必须手动带走** |
| 每日备份 | 宿主机 `docker-data/backup/`（bind mount） | 同上 |
| 站点配置（密码/密钥/端口） | 代码目录里的 `.env` | 同上，离线包**不含** `.env`，不会被覆盖，但换目录要手动带走 |

- **nginx 无需改动**：容器版 `deploy/nginx-docker.conf` 与裸机版 `deploy/software-site.nginx.conf` 都不用更新，文章图片/视频复用已有的 `/files-internal/` 内部直出通道（视频原生支持 Range 拖进度）。
- **Python 依赖与上一版完全一致**，无需新增安装任何包。
- 🚫 红线：升级过程中任何时候都**不要**执行 `docker compose down -v`，该命令会删除上述两个数据卷。

### 方式 A：离线包升级（目标机离线，推荐）

假设旧版本按离线方式部署，目录布局为：

```
某上级目录/
├── software-site.tar / postgres-16-alpine.tar / nginx-1.27-alpine.tar
└── software_site/                  # compose 项目目录（旧版解压 zip 所得）
    ├── docker-compose.yml
    ├── .env                        # 本机配置（升级要保留）
    └── docker-data/{software,backup}/
```

把新版交付目录 `software-site_docker_postgres-x86/`（含 3 个镜像 tar 和 `software_site-postgres.zip`）拷到服务器后：

```bash
# 1) 进入旧项目目录，先做一次手工备份（双保险，日常自动备份之外）
cd /path/to/软件站点/software_site
docker compose exec -T postgres pg_dump -U sitesvc -d software_site \
  | gzip > "docker-data/backup/pre-upgrade-$(date +%Y%m%d_%H%M%S).sql.gz"

# 2) 停旧容器（不加 -v：数据库卷和上传文件卷都保留）
docker compose down

# 3) 载入新镜像。应用镜像必须更新；postgres/nginx 版本没变，
#    新包里有同名 tar 时一并 load 也无害（内容相同）
docker load -i /路径/software-site_docker_postgres-x86/software-site.tar
docker load -i /路径/software-site_docker_postgres-x86/postgres-16-alpine.tar
docker load -i /路径/software-site_docker_postgres-x86/nginx-1.27-alpine.tar

# 4) 换新代码目录，把 .env 和 docker-data 从旧目录带过来
cd ..
mv software_site software_site.old
unzip /路径/software_site-postgres.zip          # 解出新的 software_site/
cp -a software_site.old/.env        software_site/
cp -a software_site.old/docker-data software_site/

# 5) 启动新版本（容器名固定为 software-site-*，会自动接回原来的两个数据卷）
cd software_site
docker compose up -d
docker compose ps                               # 四个容器都应为 running / healthy
docker compose logs -f app                      # 看到启动完成、无 Traceback 即可 Ctrl+C
```

> 说明：也可以不换目录，直接把新 zip 里的文件解压覆盖进旧目录（zip 内不含 `.env`，不会冲掉本机配置），再执行上面的第 3、5 步。保留旧目录改名的做法回退更简单，故作为推荐步骤。

### 方式 B：能联网 / 用源码构建升级

在原 compose 项目目录内用新代码覆盖（同样保留 `.env`、`docker-data/`），然后：

```bash
docker compose exec -T postgres pg_dump -U sitesvc -d software_site \
  | gzip > "docker-data/backup/pre-upgrade-$(date +%Y%m%d_%H%M%S).sql.gz"
docker compose up -d --build      # 本地重新构建 app 镜像；数据库自动迁移
docker compose ps
```

### 方式 C：裸机 systemd 部署升级（MySQL/MariaDB 或 SQLite）

```bash
# 1) 备份
sudo systemctl stop software-site
#   MySQL：
sudo bash -c 'set -a; source /etc/software-site/site.env; set +a; \
  mysqldump -u"$SITE_MYSQL_USER" -p"$SITE_MYSQL_PASSWORD" "$SITE_MYSQL_DB" \
  | gzip > /var/lib/software-site/backup/pre-upgrade-$(date +%Y%m%d_%H%M%S).sql.gz'
#   SQLite：直接复制库文件（默认 /var/lib/software-site/site.db）

# 2) 用新代码覆盖程序目录（依赖与上一版相同，无需 pip install；nginx 配置无需动）
sudo cp -a main.py db.py auth.py config.py captcha.py dllimit.py docimport.py manage.py requirements.txt /opt/software-site/
sudo cp -a templates static vendor /opt/software-site/

# 3) 启动，观察自动迁移日志
sudo systemctl start software-site
sudo journalctl -u software-site -f
```

### 方式 D：ARM64 容器手动替换文件（不重新构建镜像）

适用：ARM64 机器（飞腾/鲲鹏 + 银河麒麟 V10）上的镜像是本地构建的，x86 机器无法交叉构建；当升级内容**只是 Python 代码或模板**时，可以只替换容器内的对应文件，免去回传源码后重新构建镜像。

> 前提：不新增或升级 pip 依赖。若 `requirements.txt` / `requirements-extra.txt` 有变化，必须重新构建镜像，`docker cp` 无法补齐已安装的依赖。

本轮修复涉及 3 个文件：

| 宿主机文件 | 容器内路径 | 修改内容 |
|---|---|---|
| `main.py` | `/app/main.py` | 修复中文文件名下载报 500（`Content-Disposition` 改用 RFC 5987 编码）；文档导入大小上限改为读取站点设置 |
| `db.py` | `/app/db.py` | 站点设置新增默认项 `doc_max_mb=100` |
| `templates/admin_settings.html` | `/app/templates/admin_settings.html` | 「站点设置 → 文档导入」新增大小上限输入框 |

操作步骤：

```bash
# 1) 先备份容器内的原文件，便于回退
docker cp software-site-app:/app/main.py ./main.py.bak
docker cp software-site-app:/app/db.py ./db.py.bak
docker cp software-site-app:/app/templates/admin_settings.html ./admin_settings.html.bak

# 2) 用新文件覆盖（在源码目录下执行）
docker cp main.py software-site-app:/app/main.py
docker cp db.py software-site-app:/app/db.py
docker cp templates/admin_settings.html software-site-app:/app/templates/admin_settings.html

# 3) 必须重启容器：uvicorn 多个 worker 已加载旧模块，只拷文件不会生效
docker restart software-site-app
```

验证：

```bash
# 下载一个中文名的 zip/7z 包，应返回 200 且文件名正常，不再是 Internal Server Error
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:18080/download/<文件ID>

# 后台「站点设置」页应出现「文档导入 → MHTML / HTML 导入大小上限（MB）」，默认 100
```

注意：

- 容器名以实际为准（`docker ps` 查看，通常为 `software-site-app`）；若使用 compose，也可执行 `docker compose restart app`。
- 模板替换后同样建议重启，避免各 worker 仍使用旧模板缓存。
- 回退：把第 1 步的 `.bak` 文件拷回容器对应路径，再执行 `docker restart software-site-app`。
- 新增数据库表/列无需手工处理，应用启动时的 `migrate()` 会自动补齐。

### 升级后验证清单

1. `docker compose ps`（裸机 `systemctl status software-site`）服务正常；
2. 前台首页：原有软件、板块、置顶/推荐、评论、下载次数与升级前一致；
3. 顶部导航出现「技术文章」，`/articles` 可正常打开；
4. 后台登录正常 →「审核中心」「用户管理」可打开（打开「上传令牌」页能正常显示，即证明 `admin.upload_token` 列迁移成功）；
5. 回归修复：编辑某软件取消勾选「上架」保存，该软件立即从前台消失；
6. 新功能冒烟：后台「上传令牌」下载 Typora 脚本、编辑文章时 Ctrl+V 粘贴一张截图、传一段短视频，前台文章详情页图文与视频播放/拖进度正常。

### 回退方案

本次数据库变更只有「**新增若干张表**」和「**既有表加列/扩列（均带默认值）**」，旧版本程序会直接忽略它们，库结构对旧版本向后兼容，因此回退只需换回旧镜像和旧代码：

```bash
cd /path/to/软件站点
docker compose down                  # 仍不可加 -v
mv software_site software_site.new
mv software_site.old software_site
docker load -i 旧版交付目录/software-site.tar
cd software_site && docker compose up -d
```

仅在确认数据本身异常时才需要恢复升级前备份（会覆盖升级后产生的新数据）：

```bash
gunzip -c docker-data/backup/pre-upgrade-YYYYMMDD_HHMMSS.sql.gz \
  | docker compose exec -T postgres psql -U sitesvc -d software_site
```

## 部署方式二：裸机一键安装（银河麒麟 V10，systemd + MySQL/MariaDB）

不方便用 Docker 时的裸机方案，数据库走宿主机系统源里的 MySQL 8.0 / MariaDB（应用代码同时兼容三种后端）。

前提：目标机已配置离线系统源（`sudo apt install mysql-server-8.0`、`nginx` 可用），以及一个装了 fastapi/uvicorn/jinja2/markdown 的 Python 解释器（见下节"离线安装 Python 依赖"）。

```bash
sudo bash deploy/install.sh
```

脚本自动完成（可重复执行）：
1. `apt-get install -y nginx`；数据库自动选型：已装 mysql-server-8.0 直接用 → 已装 MariaDB 则复用（SQL 兼容，避免包冲突）→ 都没有则 `apt-get install -y mysql-server-8.0`
2. 启动数据库并写入调优配置 `max_connections=500`
3. 探测安装了 fastapi 的 Python 解释器（麒麟自带 3.8 没有这些包，通常命中 pyenv 3.11）
4. 创建数据库 `software_site`（utf8mb4）与专用账号 `sitesvc`（随机密码），顺带清除 MariaDB 默认匿名账号
5. 程序复制到 `/opt/software-site`，生成 `/etc/software-site/site.env`（数据库连接、密钥、`WEB_CONCURRENCY=CPU核数` 等，权限 600）
6. 配置 nginx（80 端口、大文件 X-Accel 直出、静态资源缓存）
7. 防火墙放行 80，注册 systemd 服务并开机自启
8. cron 每日 03:00 `mysqldump` 备份到 `/var/lib/software-site/backup/`，自动保留 7 天

安装后访问：
- 前台：`http://<服务器IP>/`
- 后台：`http://<服务器IP>/admin`，默认账号 `admin` / `admin123`，**登录后请立即在"修改密码"中修改**

> 认证插件说明：离线环境不一定装得上 `cryptography`，install.sh 把 `sitesvc` 显式建为 `mysql_native_password`，纯 Python 的 PyMySQL（已随 `vendor/` 分发）无需额外依赖即可认证；Docker 的 MySQL 场景则可直接用 `caching_sha2_password`（requirements-extra.txt 已含 cryptography）。

## 离线安装 Python 依赖（目标机没有 fastapi 时）

公司内网离线，不能用 `pip install -i 清华源` 这类在线方式。两种办法：

**办法 A：整目录拷贝（目标机与本机 CPU 架构、系统相同时最省事）**

本机依赖装在 pyenv 里，把整个版本目录拷到目标机相同路径即可：

```bash
# 本机打包
tar czf py311-with-deps.tar.gz -C /home/<用户名>/.pyenv/versions 3.11.0
# 目标机解压到相同位置后，用其解释器验证：
/home/<用户名>/.pyenv/versions/3.11.0/bin/python3 -c "import fastapi, uvicorn, jinja2, markdown, multipart; print('OK')"
```

**办法 B：wheel 离线包（通用做法）**

项目根目录自带 `wheels/` 目录，已在干净 Python 3.11 环境中离线安装并启动验证通过，**与 requirements.txt 版本严格对应**。目标机满足「x86_64 + Python 3.11」时直接用即可：

```bash
python3 -m pip install --no-index --find-links=wheels/ -r requirements.txt
```

如需自行重新下载（例如换 Python 小版本或架构），在**能上网**的机器上执行：

```bash
pip3 download -r requirements.txt -d wheels/
```

`wheels/` 只含站点运行的核心 17 个包（fastapi、starlette、anyio、idna、typing-extensions、pydantic、pydantic-core、annotated-types、typing-inspection、annotated-doc、uvicorn、click、h11、jinja2、markupsafe、markdown、python-multipart）。**不包含** psycopg2-binary / cryptography（见 `requirements-extra.txt`）——宿主机一键安装走 MySQL + vendor 版 PyMySQL，不需要它们。uvicorn 未用 `[standard]` 扩展（uvloop/watchfiles 等），标准 asyncio 事件循环即可正常运行。

**架构与 Python 版本限制（重要）：**

- `pydantic_core`、`markupsafe` 是含编译二进制的 wheel，**不能跨 CPU 架构混用**；文件名中的 `cp311` 表示只适配 Python 3.11。
- 因此自带 `wheels/` 只适用于 **x86_64 + Python 3.11**。飞腾/鲲鹏（arm64）、龙芯（mips64/loongarch），或 Python 版本不同，都必须重新下载对应 wheel。
- 银河麒麟 V10 系统自带的是 Python 3.7，**不能直接使用**，需先按后文「部署方式三 → 2. 安装 Python 3.10+（pyenv 编译）」准备好 Python 3.11。
- 在 x86_64 联网机上可交叉下载 arm64 wheel（要求 pip ≥ 21.2）：

```bash
pip3 download -r requirements.txt -d wheels-arm64 \
    --platform manylinux2014_aarch64 \
    --python-version 311 --implementation cp --abi cp311 \
    --only-binary=:all:
```

manylinux2014 基于 glibc 2.17，麒麟 V10（glibc 2.28）兼容。纯 Python 包会自动一并下载。

## 手动部署（不用脚本）

```bash
mkdir -p /opt/software-site /var/lib/software-site/files /etc/software-site
cp -r main.py config.py db.py auth.py manage.py templates static vendor /opt/software-site/
cp deploy/software-site.service /etc/systemd/system/
# 把服务文件里的 __PYTHON__ 替换为实际解释器，例如：
sed -i "s|__PYTHON__|/root/.pyenv/shims/python3|" /etc/systemd/system/software-site.service
# 生成环境文件 /etc/software-site/site.env（参考 install.sh 第 5 步的格式），chmod 600
cp deploy/software-site.nginx.conf /etc/nginx/conf.d/
systemctl daemon-reload && systemctl enable --now software-site && systemctl restart nginx
```

仅想先用 SQLite 快速跑起来（不装 MySQL）：不建 site.env，直接
`SITE_DB_TYPE=sqlite python3 -m uvicorn main:app --host 0.0.0.0 --port 8000` 即可。

## 本地开发运行

```bash
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000     # 前台运行，Ctrl+C 停止
# 或后台运行：
nohup python3 -m uvicorn main:app --host 0.0.0.0 --port 8000 > site.log 2>&1 &
```

数据默认存放在 `./data/`（可用环境变量 `SITE_DATA_DIR` 覆盖）。

## 部署方式三：源代码手动部署（逐步安装，适合想了解每个环节或定制路径）

不想用 Docker、也不想跑 `install.sh` 一把梭，而是想手动把每一步装清楚时用这份指南。它和上面的 `install.sh` 做的事完全一致，只是拆成可控的步骤，方便在没有 systemd、没有离线源、或者要装到非标准路径时调整。

### 0. 环境与工具总览

先把要装的东西列清楚，缺啥装啥。

| 类别 | 软件 | 版本要求 | 用途 | 是否必需 |
|---|---|---|---|---|
| 操作系统 | Linux（麒麟 V10 / Ubuntu 20.04+ / Debian 11+ / CentOS 7+） | - | 运行平台 | 必需 |
| 运行时 | Python | **3.10 及以上**（推荐 3.11） | 运行 FastAPI 应用 | 必需 |
| 包管理 | pip | 随 Python | 安装 Python 依赖 | 必需 |
| Web 服务器 | nginx | 1.18+ | 反向代理 + 大文件直出（`X-Accel-Redirect`） | 生产必需，开发可省 |
| 数据库（三选一） | SQLite | 随 Python | 零配置，部门级 | 开发/小规模 |
|  | MySQL | 8.0+（或 MariaDB 10.3+） | 中大型并发 | 生产可选 |
|  | PostgreSQL | 14+ | 生产推荐，Docker 默认 | 生产可选 |
| 进程守护 | systemd | 随系统 | 开机自启 + 异常重启 | 生产推荐 |
| 防火墙 | ufw 或 firewalld | 随系统 | 放行端口 | 按需 |
| 备份工具 | cron | 随系统 | 数据库每日备份 | 推荐 |

Python 依赖（`requirements.txt`，共 9 个直接包，闭包约 17 个）：

```
fastapi==0.136.3        # Web 框架
starlette==1.2.1        # FastAPI 底层（自动带入）
uvicorn[standard]==0.49.0   # ASGI 服务器
Jinja2==3.1.6           # 模板引擎
Markdown==3.10.2        # Markdown 渲染
python-multipart==0.0.32    # 表单/文件上传解析
pydantic==2.13.4        # 数据校验（FastAPI 依赖）
psycopg2-binary==2.9.11 # PostgreSQL 驱动（仅 SITE_DB_TYPE=postgres 时用）
cryptography==46.0.7    # MySQL caching_sha2_password 认证（用 mysql_native_password 可省）
```

> `vendor/pymysql/` 已随源码分发，是纯 Python 的 MySQL 驱动，**不需要 pip 安装**。所以 MySQL 场景下即使装不上 `cryptography` 也能跑（把账号建为 `mysql_native_password` 即可）。

---

### 1. 安装操作系统基础工具

```bash
# Debian/Ubuntu/麒麟系
sudo apt-get update
sudo apt-get install -y nginx curl wget tar gzip cron

# CentOS/RHEL 系
sudo yum install -y nginx curl wget tar gzip cronie
sudo systemctl enable --now crond
```

验证：`nginx -v` 能输出版本号即可。

---

### 2. 安装 Python 3.10+

麒麟 V10 / Ubuntu 20.04 自带的 Python 是 3.8，**不够**（pydantic v2、annotated-doc 等要求 3.10+）。需要装一个 3.10+ 的解释器，推荐用 pyenv 或官方 tarball，避免污染系统 Python。

#### 方式 A：pyenv（推荐，多版本管理）

```bash
# 装 pyenv（能联网时）
curl https://pyenv.run | bash

# 按提示把下面三行加到 ~/.bashrc，然后 source ~/.bashrc
export PYENV_ROOT="$HOME/.pyenv"
export PATH="$PYENV_ROOT/bin:$PATH"
eval "$(pyenv init -)"

# 装编译依赖（pyenv 是源码编译 Python，需要这些）
sudo apt-get install -y make build-essential libssl-dev zlib1g-dev \
    libbz2-dev libreadline-dev libsqlite3-dev wget curl llvm \
    libncursesw5-dev xz-utils tk-dev libxml2-dev libxmlsec1-dev \
    libffi-dev liblzma-dev

# 装 Python 3.11（编译约 5 分钟）
pyenv install 3.11.0
pyenv global 3.11.0
python3 --version        # 应显示 Python 3.11.0
```

#### 方式 B：系统源直接装（发行版源里有 3.10+ 时）

```bash
# Ubuntu 22.04+ / Debian 12+ 自带 3.10+
sudo apt-get install -y python3 python3-pip python3-venv
python3 --version
```

#### 方式 C：离线环境

参考 README 上一节「离线安装 Python 依赖」的 wheel 包方式；如果连 Python 解释器本身都没有，把 pyenv 编好的 `~/.pyenv/versions/3.11.0/` 整个目录（或官方 python-build 产物）拷到目标机同路径即可。

> **关键点**：后续所有 `pip install` 和 `uvicorn` 命令都必须用这个 3.10+ 解释器，不要用系统自带的 3.8。可以用 `which python3` 或 `python3 -c "import sys; print(sys.executable)"` 确认。

---

### 3. 安装 Python 依赖

先把源码放到目标目录，例如 `/opt/software-site`：

```bash
sudo mkdir -p /opt/software-site
sudo cp -r main.py config.py db.py auth.py captcha.py dllimit.py docimport.py \
    manage.py requirements.txt templates static vendor /opt/software-site/
cd /opt/software-site
```

#### 方式 A：能联网（用清华源加速）

```bash
python3 -m pip install --upgrade pip
python3 -m pip install -i https://pypi.tuna.tsinghua.edu.cn/simple \
    --trusted-host pypi.tuna.tsinghua.edu.cn -r requirements.txt
```

#### 方式 B：离线（用项目自带的 wheels/ 目录）

项目根目录下有 `wheels/`，内含与 `requirements.txt` 严格对应的 17 个包，已经在干净的 Python 3.11 环境中实测过「离线安装 → 应用启动 → 页面 200」全流程。x86_64 目标机直接：

```bash
python3 -m pip install --no-index --find-links=wheels/ -r requirements.txt
```

**架构 / Python 版本对照（务必先核对目标机）：**

| wheels 目录 | CPU 架构 | Python | 适用目标 |
|---|---|---|---|
| `wheels/`（自带） | x86_64 | 3.11（cp311） | x86 服务器、x86 版麒麟 V10（需自行装 Python 3.11） |
| `wheels-arm64/`（需按下述命令下载） | aarch64（飞腾/鲲鹏） | 3.11（cp311） | arm64 版银河麒麟 V10 等 |

自带的 x86_64 wheel **不能**直接拿到 arm64 麒麟上装——`pydantic_core`、`markupsafe` 是编译二进制；文件名带 `cp311`，也不能用于麒麟自带的 Python 3.7。准备 arm64 离线包的方法：在任意 x86_64 联网机上用 pip 交叉下载（pip ≥ 21.2）：

```bash
pip3 download -r requirements.txt -d wheels-arm64 \
    --platform manylinux2014_aarch64 \
    --python-version 311 --implementation cp --abi cp311 \
    --only-binary=:all:
```

把生成的 `wheels-arm64/` 拷到 arm64 目标机，用目标机上的 Python 3.11 安装：

```bash
python3.11 -m pip install --no-index --find-links=wheels-arm64/ -r requirements.txt
```

> 说明：manylinux2014 对应 glibc 2.17，麒麟 V10（glibc 2.28）满足要求；纯 Python 包会自动一并下载，无需额外处理。
> 宿主机直装走 MySQL，驱动用随源码 vendor 的 PyMySQL，**不需要** psycopg2-binary / cryptography（在 requirements-extra.txt，仅 Docker/PostgreSQL 场景用）。

#### 验证依赖

```bash
python3 -c "import fastapi, uvicorn, jinja2, markdown, multipart; print('依赖安装成功')"
# 如果用 PostgreSQL：
python3 -c "import psycopg2; print('psycopg2 OK')"
```

---

### 4. 安装并初始化数据库（三选一）

应用支持 SQLite / MySQL / PostgreSQL，靠 `SITE_DB_TYPE` 环境变量切换，**表结构同一套**，首次启动自动建表。

#### 选项 A：SQLite（零配置，开发/部门级首选）

什么都不用装，Python 自带。设 `SITE_DB_TYPE=sqlite`（或不设，默认就是 sqlite），数据库文件会生成在 `$SITE_DATA_DIR/site.db`。直接跳到第 5 步。

#### 选项 B：MySQL 8.0 / MariaDB

```bash
# 装数据库
sudo apt-get install -y mysql-server-8.0          # 或 mariadb-server
sudo systemctl enable --now mysql                 # 或 mariadb

# 调优：提高最大连接数
echo "[mysqld]
max_connections = 500" | sudo tee /etc/mysql/conf.d/software-site.cnf
sudo systemctl restart mysql

# 建库 + 专用账号（密码换成你自己的）
sudo mysql -u root <<'SQL'
CREATE DATABASE IF NOT EXISTS software_site CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- 用 mysql_native_password，纯 Python 的 pymysql 无需 cryptography 即可认证
CREATE USER IF NOT EXISTS 'sitesvc'@'localhost' IDENTIFIED WITH mysql_native_password BY '你的密码';
CREATE USER IF NOT EXISTS 'sitesvc'@'127.0.0.1' IDENTIFIED WITH mysql_native_password BY '你的密码';
GRANT ALL PRIVILEGES ON software_site.* TO 'sitesvc'@'localhost';
GRANT ALL PRIVILEGES ON software_site.* TO 'sitesvc'@'127.0.0.1';
FLUSH PRIVILEGES;
SQL
```

#### 选项 C：PostgreSQL

```bash
sudo apt-get install -y postgresql postgresql-contrib
sudo systemctl enable --now postgresql

# 建库 + 账号
sudo -u postgres psql <<'SQL'
CREATE USER sitesvc WITH PASSWORD '你的密码';
CREATE DATABASE software_site OWNER sitesvc ENCODING 'UTF8';
GRANT ALL PRIVILEGES ON DATABASE software_site TO sitesvc;
SQL

# 调优（可选）
echo "max_connections = 500
shared_buffers = 128MB" | sudo tee -a /etc/postgresql/16/main/postgresql.conf
sudo systemctl restart postgresql
```

---

### 5. 配置站点环境变量

新建环境文件 `/etc/software-site/site.env`（路径随意，后面 systemd 的 `EnvironmentFile` 指向它即可）：

```bash
sudo mkdir -p /etc/software-site /var/lib/software-site/files /var/lib/software-site/backup
sudo chmod 700 /etc/software-site

# 生成随机密钥
SECRET=$(python3 -c "import secrets; print(secrets.token_hex(32))")

# 写入环境文件（以 MySQL 为例；SQLite/PostgreSQL 见下方注释）
sudo tee /etc/software-site/site.env >/dev/null <<EOF
SITE_DB_TYPE=mysql
SITE_MYSQL_HOST=127.0.0.1
SITE_MYSQL_PORT=3306
SITE_MYSQL_USER=sitesvc
SITE_MYSQL_PASSWORD=你的密码
SITE_MYSQL_DB=software_site
SITE_DATA_DIR=/var/lib/software-site
SITE_UPLOAD_DIR=/var/lib/software-site/files
SITE_SECRET_KEY=$SECRET
SITE_NAME=软件分享中心
SITE_MAX_UPLOAD_MB=2048
WEB_CONCURRENCY=$(nproc)
EOF

sudo chmod 600 /etc/software-site/site.env
```

不同数据库的环境变量对照：

| 数据库 | 需要设置的变量 |
|---|---|
| SQLite | `SITE_DB_TYPE=sqlite`（其余数据库连接变量都不需要；库文件在 `$SITE_DATA_DIR/site.db`） |
| MySQL | `SITE_DB_TYPE=mysql` + `SITE_MYSQL_HOST/PORT/USER/PASSWORD/DB` |
| PostgreSQL | `SITE_DB_TYPE=postgres` + `SITE_PG_HOST/PORT/USER/PASSWORD/DB` |

---

### 6. 启动应用并验证

先前台跑一下确认能起来（按 Ctrl+C 停止）：

```bash
cd /opt/software-site
set -a; source /etc/software-site/site.env; set +a
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000
```

启动日志应看到类似：

```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Waiting for application startup.
INFO:     Application startup complete.
```

首次启动会自动建表 + 写入种子数据（默认管理员 `admin` / `admin123`、6 个默认板块、站点设置）。另开一个终端验证：

```bash
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:8000/          # 应返回 200
curl -s -o /dev/null -w "HTTP %{http_code}\n" http://127.0.0.1:8000/admin/login  # 应返回 200
```

确认无误后 Ctrl+C 停掉前台进程，进入生产配置。

---

### 7. 配置 nginx 反向代理（生产环境）

应用本身监听 8000，生产环境用 nginx 挡在前面：处理静态资源、大文件直出（`X-Accel-Redirect`）、上传大小限制。

```bash
sudo cp deploy/software-site.nginx.conf /etc/nginx/conf.d/software-site.conf
# 如果用 sites-enabled 风格（Debian 默认）：
# sudo cp deploy/software-site.nginx.conf /etc/nginx/sites-available/software-site
# sudo ln -sf /etc/nginx/sites-available/software-site /etc/nginx/sites-enabled/software-site

# 删掉默认站点避免冲突
sudo rm -f /etc/nginx/sites-enabled/default

# 检查并重启
sudo nginx -t && sudo systemctl restart nginx
```

> 如果应用不是装在 `/opt/software-site`，把 nginx 配置里 `location /static/` 的 `alias` 改成实际的 `static/` 目录路径。

放行防火墙端口：

```bash
sudo ufw allow 80/tcp || sudo firewall-cmd --permanent --add-port=80/tcp && sudo firewall-cmd --reload
```

此时访问 `http://<服务器IP>/` 应能看到首页，`/admin` 进后台。

---

### 8. 配置 systemd 开机自启（生产环境）

用 `deploy/software-site.service` 模板：

```bash
sudo cp deploy/software-site.service /etc/systemd/system/software-site.service
# 把 __PYTHON__ 替换成实际的 3.10+ 解释器路径
sudo sed -i "s|__PYTHON__|$(python3 -c 'import sys; print(sys.executable)')|" \
    /etc/systemd/system/software-site.service

sudo systemctl daemon-reload
sudo systemctl enable --now software-site
sudo systemctl status software-site        # 应显示 active (running)
```

`software-site.service` 已经通过 `EnvironmentFile=/etc/software-site/site.env` 加载第 5 步的配置，`ExecStart` 用 127.0.0.1:8000 只监听本机，外部访问由 nginx 转发。

---

### 9. 配置数据库每日备份（推荐）

```bash
# MySQL
echo "0 3 * * * mysqldump -u sitesvc -p'你的密码' software_site | gzip > \
  /var/lib/software-site/backup/site-\$(date +\%F).sql.gz && \
  find /var/lib/software-site/backup -name 'site-*.sql.gz' -mtime +7 -delete" \
  | sudo crontab -

# PostgreSQL
echo "0 3 * * * PGPASSWORD='你的密码' pg_dump -U sitesvc -h 127.0.0.1 software_site | gzip > \
  /var/lib/software-site/backup/site-\$(date +\%F).sql.gz && \
  find /var/lib/software-site/backup -name 'site-*.sql.gz' -mtime +7 -delete" \
  | sudo crontab -

# SQLite：直接复制库文件即可
echo "0 3 * * * cp /var/lib/software-site/site.db /var/lib/software-site/backup/site-\$(date +\%F).db && \
  find /var/lib/software-site/backup -name 'site-*.db' -mtime +7 -delete" \
  | sudo crontab -
```

---

### 10. 部署后验证清单

1. `systemctl status software-site` → active (running)，`systemctl status nginx` → active (running)
2. `curl -I http://127.0.0.1/` → HTTP 200
3. 浏览器打开 `http://<服务器IP>/` → 首页正常，有默认板块
4. 打开 `http://<服务器IP>/admin` → 用 `admin` / `admin123` 登录，**立即在「修改密码」改掉默认密码**
5. 后台「软件管理」添加一个测试软件（随便填信息，不上传文件也行），前台能搜到
6. 上传一张图片测试：后台「上传令牌」页下载脚本，或直接在文章编辑框 Ctrl+V 粘贴截图
7. 数据库备份目录 `/var/lib/software-site/backup/` 有权限写入

---

### 常见问题排查

| 现象 | 原因 / 解决 |
|---|---|
| `ModuleNotFoundError: No module named 'fastapi'` | 用了系统 Python 3.8。改用 pyenv 的 3.10+：`which python3` 确认路径，或直接写绝对路径 `/root/.pyenv/shims/python3` |
| 启动报 `psycopg2.OperationalError` | `SITE_DB_TYPE=postgres` 但没装 PostgreSQL 或密码不对。检查 `site.env` 的 `SITE_PG_*` |
| 启动报 `pymysql.err.OperationalError: (1045, ...)` | MySQL 账号密码不对，或认证插件不匹配。确认账号用 `mysql_native_password` 建立 |
| 浏览器访问 502 Bad Gateway | nginx 在跑但应用没起来。`systemctl status software-site` + `journalctl -u software-site -f` 看日志 |
| 上传文件报 413 Request Entity Too Large | nginx 的 `client_max_body_size` 太小。改 `/etc/nginx/conf.d/software-site.conf` 后 `nginx -t && systemctl restart nginx`，同时确保 `SITE_MAX_UPLOAD_MB` 一致 |
| 中文乱码 | MySQL 建库时没指定 utf8mb4；PostgreSQL 建库时没指定 UTF8。删库重建，应用会自动建表 |
| 大文件下载慢/不支持断点续传 | 没配 nginx 直出。确认 nginx 配置里有 `location /files-internal/ { internal; alias /; }`，且应用通过 `X-Accel-Redirect` 返回 |
| 后台登录后被踢回登录页 | `SITE_SECRET_KEY` 改了但浏览器还存着旧 session cookie，清掉 cookie 重登即可；或多个 worker 各自的密钥不一致（统一用 `site.env`） |

---

# 常用操作详解

## 一、启动 / 停止服务

### 生产环境（systemd 方式安装后）

```bash
sudo systemctl start  software-site     # 启动网站服务
sudo systemctl stop   software-site     # 停止网站服务
sudo systemctl restart software-site    # 重启（改配置后必须执行）
sudo systemctl status software-site     # 查看运行状态
sudo journalctl -u software-site -f     # 实时查看服务日志

sudo systemctl enable  software-site    # 设置开机自启
sudo systemctl disable software-site    # 取消开机自启
```

nginx（负责 80 端口入口和大文件直出）同样管理：

```bash
sudo systemctl start|stop|restart|status nginx
```

> 注意：`stop` 只停网站服务；若 nginx 还在运行，访问 80 端口会得到 502。要让网站完全不可访问，两个服务都要停。

### 本地开发环境（未装 systemd 服务时）

```bash
# 前台启动（终端关掉即停止）
python3 -m uvicorn main:app --host 0.0.0.0 --port 8000

# 后台启动
nohup python3 -m uvicorn main:app --host 0.0.0.0 --port 8000 > site.log 2>&1 &

# 停止后台启动的服务
pkill -f 'uvicorn main:app'
# 或先查进程号再精确停止
pgrep -af 'uvicorn main:app'
kill <进程号>
```

> 本机 `python3` 可能指向麒麟自带的 3.8（无 fastapi）。若报 `ModuleNotFoundError: No module named 'fastapi'`，请改用安装了依赖的解释器，例如 `/home/<用户名>/.pyenv/shims/python3`。生产环境以 `/etc/systemd/system/software-site.service` 中 `ExecStart=` 一行的解释器路径为准。

## 二、调整站点名称

站点名称由环境变量 `SITE_NAME` 控制（默认"软件分享中心"），显示在顶栏、页脚和浏览器标题。

**生产环境：**

```bash
sudo vi /etc/systemd/system/software-site.service
# 找到 Environment=SITE_NAME=软件分享中心 一行，改为例如：
#   Environment=SITE_NAME=研发部软件库
sudo systemctl daemon-reload
sudo systemctl restart software-site
```

**本地开发：** 启动时直接带环境变量：

```bash
SITE_NAME=研发部软件库 python3 -m uvicorn main:app --port 8000
```

## 三、调整上传大小上限

上传上限由两处共同控制，**必须同时修改**：

1. 网站服务：环境变量 `SITE_MAX_UPLOAD_MB`（默认 2048，即 2 GB）
2. nginx：`client_max_body_size`（在 `/etc/nginx/conf.d/software-site.conf`，默认 2048m）

```bash
# 1) 改网站服务上限，例如调到 4096 MB
sudo vi /etc/systemd/system/software-site.service
#    Environment=SITE_MAX_UPLOAD_MB=4096
sudo systemctl daemon-reload && sudo systemctl restart software-site

# 2) 改 nginx 上限
sudo vi /etc/nginx/conf.d/software-site.conf
#    client_max_body_size 4096m;
sudo nginx -t && sudo systemctl restart nginx
```

> 建议：超过 1 GB 的文件不要走浏览器上传（慢且易中断），把文件放到服务器任意目录（如 `/srv/software/`），在后台"添加软件"时选择"填写服务器路径"，网站直接引用该路径分发，不复制、无大小限制。

## 四、增加 / 管理多个管理员

系统支持任意多个管理员账号，账号数据存于数据库中，**增删后立即生效，无需重启服务**。使用程序目录下的 `manage.py`：

```bash
cd /opt/software-site          # 本地开发则 cd 到代码目录
```

**生产环境注意**：数据库连接信息在 `/etc/software-site/site.env`，先加载环境变量再运行；解释器用服务文件 `ExecStart=` 中那一个：

```bash
sudo bash -c 'set -a; source /etc/software-site/site.env; set +a; \
  /root/.pyenv/shims/python3 /opt/software-site/manage.py <命令>'
```

命令一览：

```bash
# 添加管理员（不写密码则自动生成随机密码并打印）
python3 manage.py add-admin zhangsan
python3 manage.py add-admin zhangsan Zhang@123

# 列出所有管理员
python3 manage.py list-admin

# 重置某管理员密码（不写密码则生成随机密码；会踢掉其当前登录会话）
python3 manage.py set-password zhangsan
python3 manage.py set-password zhangsan New@1234

# 删除管理员（系统至少保留一个，删最后一个会被拒绝）
python3 manage.py del-admin zhangsan
```

所有管理员权限相同，均可登录 `/admin` 后台；建议每人登录后自行在"修改密码"中改掉初始密码。

## 五、其他配置项

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `SITE_DB_TYPE` | sqlite（Docker 镜像内为 postgres） | 数据库类型：`postgres` / `mysql` / `sqlite`（写 `postgresql`、`pg` 也会归一为 postgres） |
| `SITE_PG_HOST` / `SITE_PG_PORT` / `SITE_PG_DB` | 127.0.0.1 / 5432 / software_site | PostgreSQL 地址与库名（Docker Compose 已通过环境变量自动配置） |
| `SITE_PG_USER` / `SITE_PG_PASSWORD` | sitesvc / - | PostgreSQL 账号与密码 |
| `SITE_MYSQL_HOST` / `SITE_MYSQL_PORT` | 127.0.0.1 / 3306 | MySQL 地址（裸机 install.sh / 数据库独立部署时使用） |
| `SITE_MYSQL_USER` / `SITE_MYSQL_PASSWORD` / `SITE_MYSQL_DB` | sitesvc / - / software_site | MySQL 账号与库名 |
| `SITE_MYSQL_SOCKET` | 空 | 非空则走 unix socket 连接（更快，限同机） |
| `SITE_NAME` | 软件分享中心 | 站点标题 |
| `SITE_DATA_DIR` | ./data（生产 /var/lib/software-site） | SQLite 库与上传文件目录 |
| `SITE_UPLOAD_DIR` | $SITE_DATA_DIR/files | 浏览器上传文件的存放目录 |
| `SITE_MAX_UPLOAD_MB` | 2048 | 浏览器上传上限（MB） |
| `SITE_SECRET_KEY` | 内置默认值 | 会话签名密钥，生产环境务必改为随机字符串 |
| `WEB_CONCURRENCY` | 1 | uvicorn 工作进程数（install.sh 设为 CPU 核数） |

修改方式同"调整站点名称"：编辑 `/etc/systemd/system/software-site.service` 的 `Environment=` 行 → `daemon-reload` → `restart`。

## 六、内容与评论运营（后台新功能）

**一个软件挂多个包**：添加/编辑软件时，"软件包文件"区点"＋ 再添加一个软件包"即可增加行；每行三选一——填服务器绝对路径（GB 级大包推荐，网站只引用不复制）或选择浏览器上传文件，并给这个包写备注标签（如"64位安装包""ARM64 安装包""离线授权包"）。访客在详情页按标签分别下载，每个包独立计数。编辑页可改包标签、勾选删除旧包、继续追加新包。

**评论与图形验证码**：访客提交评论时弹窗输入 4 位图形验证码（服务端生成 SVG，零图片库依赖，5 分钟有效且一次性使用），通过后评论进入"待审核"，只有管理员在`评论审核`里点"通过"，评论才对所有人可见。同一 IP 每小时最多 10 条评论，超出会被拦下。不想开放评论时在`站点设置`取消勾选"允许访客提交评论"即可，已通过的评论仍然显示。

**置顶与推荐**：软件管理列表里点"置顶"（卡片加"顶"标并排到板块最前，再点取消）、"推荐"（卡片右上角加"荐"角标）。

**板块（分类）**：`板块管理`可新增、改名、换图标与主题色、上下移调整首页顺序、勾选"显示"控制整块是否在首页出现（隐藏后该板块软件不在首页展示，但搜索和分类筛选仍能找到）。

**站点文字随时改**：`站点设置`里的首页主副标题、顶部公告条、页脚文字与联系方式都是存数据库的，保存后约 30 秒内全站生效（每个 worker 进程各自缓存 30 秒），无需重启服务。`维护模式`勾上后访客只能看到维护提示页（HTTP 503），管理员仍可正常进后台整理内容，升级维护时用。

**IP 黑名单**：`IP黑名单`里加一条即封禁，被封 IP 无法下载也无法评论；写 `192.168.10.`（以点结尾）表示封整个网段。

**数据看板与导出**：看板含近 7 日下载趋势柱状图与搜索热词（纯 CSS/SVG 绘制，离线可用）；`下载日志`和`软件管理`都支持导出 CSV（带 BOM，Excel 直接打开不乱码），日志里能看到下载的具体是哪个包。

**操作审计**：`操作审计`记录最近 300 条管理动作（登录、软件/板块增删改、评论审核、设置修改、IP 封禁），含操作人与来源 IP，多管理员协作时可追溯。

**技术文章与导入 HTML/MHTML**：技术文章有三种正文形态——
- *Markdown*：编辑框支持粘贴/拖拽上传图片视频，也可用 Typora 配合上传令牌自动传图（见后台`上传令牌`页）；
- *文档模式*：在文章编辑页选「文档模式」导入 `.html/.htm/.mhtml/.mht`（浏览器「网页，全部」或「单个文件」另存的产物），系统自动抽取正文、把归档里的图片全部解码转存到本站媒体目录（占用与原归档相当的空间），链接改写为站内地址，并做白名单清洗（移除 script/style/事件属性/危险链接，防存储型 XSS）；归档未收录的懒加载外链图由服务端限时兜底补抓（只对图片地址，绝不请求文章里的普通链接）；**一次选择多个文件会自动合成一篇"合集"文章**——每个文件成为一个子篇章，详情页顶部生成目录锚点导航，正文作为前言，适合系列教程/多章节文档；也可在编辑页手工增删子篇章、调整顺序；
- *网页应用模式*：选「网页应用模式」导入单个 `.html`（如 pdf.js 单文件工具箱），文件原样保存，文章页用沙箱 iframe（不含同源权限）直接运行，同时提供「下载离线 HTML 文件」按钮，读者可下载后断网使用；正文区还可写 Markdown 使用说明。应用模式仅用于可信来源，投稿员导入的应用同样要管理员审核通过才发布。单文件上限默认 100MB，可在「站点设置 → 文档导入」中调整。

**文章附件**：任意形态的文章（含合集）都可在编辑页底部挂附件——浏览器上传文件（PDF/MHTML/HTML/Office 文档/压缩包/电子书/iso 等，禁止可执行文件，单个最大 2GB）或填写网页链接；读者在文章详情页底部的附件区点击下载（文件类强制弹出保存对话框），每个附件可写显示名称。

## 运维备忘

- 服务管理：`systemctl status|start|stop|restart software-site`
- 日志：`journalctl -u software-site -f`
- 数据库备份：每日 03:00 自动 `mysqldump` gzip 到 `/var/lib/software-site/backup/site-日期.sql.gz`，保留 7 天
- 恢复数据库：`systemctl stop software-site && zcat backup/site-xxxx.sql.gz | mysql -u root software_site && systemctl start software-site`
- SQLite 模式备份：直接复制 `site.db` 文件（每日 cron 已配置）
- 大文件建议统一放在 `/srv/software/` 等目录，后台添加软件时填绝对路径，网站直接引用不复制
- 迁移服务器：停服务后拷贝程序目录 + `/var/lib/software-site`（上传文件）+ 新机器重跑 `install.sh` 后导入 mysqldump 备份即可

## 开源协议与第三方声明

本项目采用 **MIT License** 发布，版权归 © 2026 钟友兵 所有。完整协议文本见 [LICENSE](LICENSE)。

- 允许自由使用、复制、修改、合并、发布、分发、再许可及商业使用，但需在软件的所有副本或重要部分中保留版权声明与许可声明。
- 软件按“原样”提供，不附带任何明示或暗示的担保（包括但不限于适销性、特定用途适用性及非侵权担保）。

项目内置或依赖的第三方组件（PyMySQL、FastAPI、Starlette、Uvicorn、Jinja2、Markdown 等）各自遵循其原许可证，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；内置的 PyMySQL 许可证文本位于 [vendor/pymysql/LICENSE](vendor/pymysql/LICENSE)。

## 更新日志

> 按时间倒序记录功能新增与缺陷修复。
>
> 版本号规则：每次新增或改进一个功能，次版本号 +1（如 1.17.0 → 1.18.0）。当前版本 v1.21.0，统一维护在 `config.py` 的 `APP_VERSION`。

### 2026-12-01

**新增**
- 电子书批量上传：后台“电子书”页面新增“批量上传电子书”，选择分类后可一次选择多个 PDF / EPUB 文件，标题自动取文件名（去掉扩展名），按选择顺序追加到该分类末尾。
- 图片素材批量上传：后台“图片素材”页面新增“批量上传图片”，选择板块后可一次选择多张图片，标题自动取文件名；同时新增 bmp 格式支持（jpg / jpeg / png / gif / webp / bmp）。
- 批量上传结果会提示成功与跳过数量，跳过原因（格式不支持、超出大小限制）在全部失败时返回。

**版本**
- 站点版本号升级到 v1.21.0。

### 2026-11-23（v1.20.0）

**修复**
- 修复更新记录功能上线前已审核通过的投稿软件没有“最近更新”消息的问题：审核记录只在功能上线后才会写入，历史投稿因此缺失。数据库迁移新增幂等补齐逻辑，为已发布且没有任何更新记录的投稿软件按原审核时间补一条“投稿审核通过（历史记录）”，`/updates` 与顶部最近更新消息即可覆盖这些内容。

### 2026-11-23

**新增**
- 投稿员更新审核：已发布的软件、漏洞补丁、技术文章在“我的投稿”中新增“申请更新”，投稿员可重新编辑并提交审核。更新采用暂存稿机制，审核通过前原记录保持发布状态、旧版本继续供局域网客户端下载；管理员审核通过后按最新版本合并发布（保留原文件下载量与浏览数），驳回则原版本不受影响，投稿员可继续修改更新稿。
- 已发布软件顶部“最近更新”改为系统自动消息：后台新增软件、编辑软件、软件投稿/更新审核通过时自动写入更新记录，顶部消息点击进入 `/updates` 更新记录列表，再点任意记录跳转到对应软件详情页。原手动公告条保留，两者同时展示。

**版本**
- 站点版本号升级到 v1.19.0，静态样式版本更新为 20261123a。

**验证**
- 临时 SQLite 实例端到端验证：软件、漏洞、文章三类更新稿的创建、保存、驳回、继续修改、审核通过合并均正常；更新待审期间前台仍展示旧版本；审核通过后前台切换为新版本，更新稿消失。
- 验证后台新增/编辑软件自动生成更新消息，`/updates` 列表与顶部消息链接、跳转正确；管理员编辑更新稿时强制保持待审核状态，无法绕过审核直接上架。

### 2026-11-12

**新增**
- 站点版本号：软件页面右上角“关于本站”信息面板显示当前版本 v1.17.0；版本号统一维护在 `config.py` 的 `APP_VERSION`，后续每新增或改进一个功能自动递增次版本号。
- 公告栏：顶部导航新增“公告栏”（/announcements），展示管理员发布的通知；留言板右侧同步显示最新 5 条公告摘要。后台“公告栏”可发布、编辑、删除、显示隐藏多条公告，正文支持 Markdown，附件支持 docx / pdf（单文件上限 100MB）。docx 上传后经 mammoth 自动转换为 HTML，访客在公告详情页直接在线阅读；PDF 使用浏览器内嵌阅读器预览，两种附件都可下载原文件。
- 默认主页：站点设置新增“默认主页”，可将软件下载、公告栏、技术文章、网址导航、漏洞管理、教学视频、图片素材、音乐、电子书、留言板、统计总览任一页面设为访客访问根路径时的默认页。软件列表保留在 /software，搜索、分类、标签链接不受影响。

**修复**
- 修复顶部导航最后一项“管理后台”被右侧 i 按钮区域挤出并裁掉一部分文字的问题：i 按钮改为绝对定位贴到顶栏右侧，导航链接间距收紧并预留按钮区域，导航可完整显示全部入口。

**验证**
- 临时 SQLite 实例验证：发布纯文本与 docx / pdf 公告、显示隐藏、删除附件、删除公告均正常；docx 转换后的 HTML 内容完整且可直接打开；留言板右侧与公告栏列表同步展示。
- 默认主页依次切换公告栏、音乐、教学视频、留言板、软件下载，访问 / 均正确跳转到目标页；/software 与带搜索参数的根路径仍返回软件列表。
- 浏览器实测留言板三栏布局正常，公告详情页 PDF 内嵌预览与下载按钮可用，控制台无 JS 错误。

### 2026-11-11

**修复**
- 修复后台“网址导航”取消勾选“显示”并保存后不生效、前台仍展示、重新进入后台又变回勾选的问题：复选框取消后浏览器不会提交 `visible` 字段，而后端更新接口默认值写成 1，导致被重新写回“显示”；导航分类与软件分类的更新接口存在同样问题，一并改为默认 0。
- 修复部分电视浏览器（TCL 电视 + TVBro / 较旧 Android WebView）在“图片素材”页点击“全屏滚动播放”后看不到画面、也无法自动滚动的问题：全屏浮层与验证码 / 站点信息弹窗改用 `top/left/right/bottom` + 宽高显式定位，不再依赖旧内核不支持的 CSS `inset` 简写；同时补充 `webkit` 前缀的原生全屏 API 与退出事件，只有真正进入过原生全屏才响应退出，浏览器不支持或被拒绝时仍保留铺满视口的页面内全屏浮层。
- 全屏图片切换前预取下一张，电视端解码较慢时也能按 5 秒间隔正常滚动。

**新增**
- 电视 / 大屏可直接访问 `/photos?fullscreen=1` 打开页面即自动进入全屏滚动播放，加 `&mode=random` 为随机、`&mode=loop` 为循环；自动进入时按一次遥控器按键会再次尝试请求系统级全屏。

**验证**
- 本机局域网地址访问 `/photos?fullscreen=1`：全屏浮层尺寸与视口完全一致（无留白），5 秒间隔稳定自动切换（实测中位 4999.9ms），点击“退出全屏”正常隐藏浮层，无控制台错误。

### 2026-11-10

**改进**
- 前台“软件下载”页改为铺满屏宽（左右仅留 14px）：卡片式固定 5 列、卡片统一 190px 高，标题/标签/说明各占一行超出省略，不再因软件名过长把卡片拉高；列表式并排两列、每行 76px 等高，名称与说明单行省略，窄屏先隐藏下载次数与多余标签（≤1300px 卡片降为 4 列，≥901px 列表保持两列）。
- 后台“软件管理”表格改为固定列宽：软件名列吃剩余宽度并单行省略（悬停看全名），操作列固定 280px，“置顶/推荐/编辑/删除”始终一行、不再换行或跑出面板；管理区同前台一样铺满屏宽，窗口 ≤1500px 时自动隐藏“添加时间”列。
- 修复音乐下载文件名：客户端点击下载时按音乐标题生成文件名（自动保留原扩展名、支持中文），不再使用随机存储文件名。
- 顶部导航“注册账号”移动到“软件统计总览”右侧、“管理后台”左侧。
- 后台左侧菜单从“统计看板”到“退出登录”改为两列布局；菜单过高时侧栏内部滚动，不影响主内容。
- “软件管理”新增分类筛选：侧栏“软件管理”下方仅在软件管理页显示分类条，点击后只列出该分类软件；置顶/推荐/删除后保留当前分类筛选。

**新增**
- 音乐定时广播：后台“音乐”→“定时广播”可新增多条计划，按星期（含“工作日 / 周末 / 每天”快捷勾选）和开始/结束时段，对某个音乐分类（或分类下的某个专辑）按列表循环 / 随机 / 单曲循环播放；计划可编辑、启用/停用、删除、排序。前台 `/api/music/schedule` 仅返回启用计划的已上架曲目；访客停留在“音乐”页面时，到点自动切换到广播曲目并播放，时段结束自动暂停播放并恢复原列表，页面顶部与播放器显示广播计划与当前广播状态。时段不支持跨天，结束时间需晚于开始时间；自动播放可能被浏览器策略拦截，页面会提示手动点击。删除分类前会检查是否被广播计划引用，删除专辑时相关计划自动回落为“整个分类”。

**验证**
- 布局改版先用临时对比预览页确认（可切换改进前/改进后，确认后已删除），再落地：1920 / 1366 两档宽度实测卡片式 5 列等高、列表式两列等高，后台四个操作按钮均在一行且未超出面板。
- 本机预览容器（连接现有 PostgreSQL 数据）验证：1600px 宽下软件页每行 5 张卡片；后台登录后侧栏为两列、分类条位于“软件管理”下方，点击“办公应用”只显示该分类 1 条软件，置顶/推荐/编辑/删除按钮均位于面板内。
- 定时广播：本机容器内验证新增/编辑/删除/启停、时间与星期校验（结束早于开始、格式错误、未选星期、专辑不匹配均被拦截）、API 只返回启用计划的已上架曲目；浏览器实测时段内自动进入广播并播放，时段结束后自动暂停、移除广播列表并恢复原分类列表，测试计划已清理。

### 2026-11-09

**新增**
- 音乐支持按分类批量上传：后台“音乐”→“批量上传音乐”可一次多选音频文件，标题自动取文件名（去掉扩展名，保留中文与“歌手 - 歌名”格式），按选择顺序追加到所选分类末尾；格式不支持或超过 100MB 的文件自动跳过，完成后提示成功与跳过数量，并写入操作审计。
- 音乐新增独立的“专辑”层级（分类 → 专辑 → 歌曲）：后台可在“音乐专辑”区块按分类新增/改名/显示隐藏/排序/删除专辑，单曲上传、批量上传与列表行内编辑均可选择所属专辑（专辑下拉按所选分类自动过滤，后端校验专辑必须属于该分类）；分类下仍有专辑时需先删除专辑才能删除分类。删除专辑时歌曲保留并回落为“未分专辑”，不删除音频文件。
- 前台音乐页在分类栏下新增专辑筛选（“全部”+ 各专辑），选择分类或专辑后只播放当前列表，列表循环 / 随机 / 单曲、上一首下一首与下载逻辑保持不变；专辑可下架而不影响歌曲在分类中展示。

**交付**
- 本机与远程 arm64（ht706）均完成验证：批量上传 2 首有效音频 + 1 个非法文件 → 成功 2 首、跳过 1 个，标题、排序号、上架状态与页面提示均正确；专辑层级覆盖建专辑、同分类重名拦截、单曲/批量上传归入专辑、跨分类专辑拒绝、前台按分类/按专辑筛选与分类推断、专辑排序、下架、改名、删除后歌曲回落、有专辑分类删除拦截，测试数据已清理。
- 更新 `software-site_docker_postgres`：amd64 / arm64 镜像与源码包替换为本次版本，`SHA256SUMS` 同步校验。

### 2026-11-08

**新增**
- 图片素材支持板块背景音乐：后台在“图片素材”分类行上传/替换/移除背景音乐（mp3/wav/ogg/m4a/aac/flac，上限 100MB）；前台模式栏新增“背景音乐”按钮，切换板块时自动切换音源，循环/随机播放图片可同时循环播放当前板块背景音乐。
- 顶部导航“图片素材”右侧新增“音乐”：后台可对音乐分类并新增/改名/排序/隐藏/删除，按分类上传音乐（上限 100MB），列表行内编辑、板块内上下移、试听与删除；前台按分类切换，支持列表循环、随机播放、单曲播放、上一首/下一首，并可下载当前音乐到本地。
- “音乐”右侧新增“电子书”：后台可对电子书分类并上传 PDF / EPUB（上限 500MB），支持编辑、排序、上下架、删除；前台按分类浏览，PDF 直接在线阅读，EPUB 由内置解析器按目录渲染章节（章节与资源走白名单路由并清洗脚本，沙箱 iframe 展示），均可下载到本地。
- “电子书”右侧新增“留言板”：访客可留言或提软件需求（昵称、可选联系方式、图形验证码，同 IP 每小时限 5 条）；后台可查看、回复、审核通过/驳回/删除，审核通过后前台公开展示，管理员回复显示在留言下方。
- 媒体直出（`X-Accel-Redirect`）补齐下载语义：带 `download=1` 时返回 `Content-Disposition: attachment`，音乐、电子书、图片素材均可正常下载。
- 后台列表支持“卡片式 / 列表式”两种显示风格：管理员在“站点设置 → 前台展示风格”统一切换，作用于客户端首页软件列表、技术文章、电子书、网址导航；保存后对全站访客立即生效（默认卡片式）。
- 顶部导航固定单行展示：压缩链接内边距与字号并禁止换行，空间不足时由导航区域自身横向滚动，不再折成两行，也不会撑出页面横向滚动条。

**交付**
- 本机与远程 arm64（ht706）均完成构建与全链路验证：35 项 HTTP 测试全 PASS（音乐分类/上传/播放/下载、EPUB 阅读与脚本清洗/路径穿越防护、背景音乐上传与前台下发、留言板验证码/待审核/回复/通过公开、后台未登录拦截），两端浏览器验证图片背景音乐切换、音乐播放器三种模式、EPUB 目录与章节切换、留言板验证码弹窗均 PASS，测试数据已清理。
- 前台展示风格由管理员统一控制：站点设置可选“卡片式 / 列表式”，分别作用于客户端首页软件列表、技术文章、电子书与网址导航，访客无需自己设置，默认卡片式。
- 更新 `software-site_docker_postgres`：amd64 / arm64 镜像与源码包替换为本次版本，`SHA256SUMS` 同步校验。

### 2026-11-06

**新增**
- 顶部导航“教学视频”右侧新增“图片素材”：后台支持板块新增/改名/排序/隐藏/删除，图片上传、编辑、替换、排序、上下架、删除；前台按板块切换，支持循环播放、随机播放、单张查看与全屏滚动播放，所有模式只作用于当前板块，无板块图片归入“未分类”。

**交付**
- 本机与远程 arm64（ht706）均完成构建与全链路验证：建板块、批量上传、前台分组过滤、循环/随机自动切换、单张不自动轮播、全屏进入/退出、显隐、板块内排序、有图板块删除拦截、未登录后台 307 均通过。
- 更新 `software-site_docker_postgres`：amd64 / arm64 镜像与源码包替换为本次版本，`SHA256SUMS` 同步校验。

### 2026-11-05

**新增**
- 教学视频支持板块分类：后台可新建/改名/排序/隐藏/删除板块，上传和编辑视频时选择所属板块；前台按板块切换，循环、随机、点击播放均只在当前板块内进行，无板块的老视频归入“未分类”。

**交付**
- 远程 arm64（ht706）同步本次全部改动，重新构建 `software-site-arm:latest` 并完成全链路验证：投稿限额按单个软件项目计算（含编辑时保留文件、扣除待删除文件）、教学视频上传/随机播放/删除、统计总览、详情页评分、`.md` 白名单与设置页文案均通过。
- 更新 `software-site_docker_postgres` 离线交付目录：amd64 / arm64 应用镜像与源码包全部替换为本次构建版本，`SHA256SUMS` 同步更新并校验通过。

### 2026-11-04

**新增**
- 软件包上传支持 `.md` 文档（软件白名单 `ALLOWED_EXTENSIONS` 增加 `.md`）。
- 评论区支持表情符号与图片：可直接 Ctrl+V 粘贴截图或点“插入图片”，图片上限 5MB，按 IP 限制 20 张/小时，随评论审核后展示。
- 软件详情页新增多维度五星评价（默认“最受欢迎”“最有创意”“开源免费”），下载栏上方实时显示各维度平均星级、评分人数与累计下载量；同一访客每维度只计一次，可修改分数。
- 顶部导航在“漏洞管理”右侧新增“注册账号”“教学视频”“软件统计总览”：
  - 注册账号跳转投稿员注册页；
  - 教学视频：后台新增独立“教学视频”板块，可上传 mp4/webm/m4v/mov、填写标题/简介/排序/上下架，前台随机播放已上架视频（不再从文章抽取）；
  - 统计总览按下载量与各维度星级生成排行图与数据表。
- 添加/编辑软件新增必填项“软件开发者 / 上传分享者”与“软件授权方式”（开源免费、免费授权激活、免激活使用闭源、付费授权激活、破解逆向）。
- 管理员可设置投稿员单个文件限额（默认 100MB）与**单个软件项目的总容量限额**（默认 500MB，即一个软件下所有上传文件合计，不是账号累计），并勾选允许投稿员选择的授权方式（默认不含“付费授权激活”；全部不勾选表示不限制）。

**数据库**
- 三方言 `software` 表新增 `developer`、`license_type`；新增 `rating_dimension`、`software_rating`、`comment_image`、`teach_video` 表与索引；老库通过 `COLUMN_MIGRATIONS + migrate()` 幂等升级，首次启动自动种入 3 个评价维度。

**验证**
- 本地 SQLite 与 PostgreSQL 均完成建库、老库升级、`.md` 上传、限额拦截、授权方式限制、评分去重/改分、评论图片渲染与统计页检查；教学视频板块完成上传、编辑、上下架、排序、删除与前台随机播放验证。
- 修正限额口径：500MB 按单个软件项目计算（含编辑时保留文件、扣除待删除文件），不再按投稿员账号累计。

### 2026-11-03

**修复**
- 真实身份证号注册被误报“前 6 位行政区划代码无效”。原因：区划表只收录现行县级代码，而身份证记录的是**签发时**的代码，历史撤并旧码（如 341402 巢湖、522201 铜仁、542301 日喀则）、不设区地级市代码（620200 嘉峪关、460300 三沙）及港澳台代码不在表中。现合并 1981–2025 历年县级代码、现行代码与开发区/新区代码，`regions.py` 扩充至 6584 个，非法代码（如 999999）仍会被拒绝。

**交付**
- 重新构建并导出 amd64 / arm64 应用、PostgreSQL、nginx 镜像。
- 新增 `software-site_docker_postgres/arm64/`：远程主机源码包 + arm64 镜像 + SHA256SUMS。

### 2026-11-02

**新增**
- 投稿员自助注册：登录页入口，填写账号、密码、身份证号、单位/部门；校验 18 位格式、GB 11643 校验码、出生日期、行政区划前 6 位及重复注册，错误时给出明确提示。
- 管理员审核：待审核账号禁止上传任何内容；后台“投稿员审核”支持通过/驳回（驳回必须填写理由）；通过后可上传软件、技术文章、漏洞补丁。
- 安全：身份证号仅保存 HMAC-SHA256 摘要（查重）与脱敏展示；注册按 IP 限流 10 次/小时；审核接口仅管理员可访问。

**修复**
- 投稿员上传软件报 Internal Server Error。根因是 `_collect_files()` 需要 4 个参数，实际调用只传 3 个，触发 `TypeError: missing 1 required positional argument: 'uploads'`；已补齐全部调用点，并回归中文文件名上传/下载。

**兼容与部署**
- 三方言新增 `admin.id_card_hash/id_card_mask/unit_dept/approval_status/approval_note/reviewed_at` 及 `register_attempt` 表；老库通过 `COLUMN_MIGRATIONS + migrate()` 幂等回填，存量与手工账号默认视为已通过。
- 远程 arm64（银河麒麟 V10）同步、重建并完成全链路验证；离线安装脚本按 `uname -m` 自动选择 amd64 / arm64 镜像。

### 2026-10-20

**修复与改进**
- 修复中文文件名软件包下载返回 500：`Content-Disposition` 直接写中文触发 latin-1 编码异常，改用 RFC 5987 的 `filename*`。
- MHTML / HTML 导入大小上限由 `main.py` 硬编码 64MB 改为站点设置项（默认 100MB）。

**文档与交付**
- 新增“方式 D：ARM64 容器手动替换文件（不重新构建镜像）”升级说明。
- 重新打包 Docker 离线交付目录（镜像 + 源码 + 离线安装脚本）。

### 2026-10-11

**修复**
- 软件管理无法上传 `mhtml/mht` 附件：软件包白名单缺少对应后缀。
- 上传功能“失效”多为浏览器缓存旧静态资源，非服务端问题；相关页面统一升级静态资源版本号。

**新增**
- 软件包支持三种互斥输入方式：服务器路径、外部下载链接、浏览器上传文件。
- 外部下载链接校验仅允许 `http/https`，下载走 302 跳转并正常计数，前后台均显示外链标识。

### 2026-10-04

**新增**
- 多文件 MHTML / HTML 导入自动合成“合集”文章：新增 `article_part` 子篇章表，详情页生成目录锚点导航，支持子篇章增删改与排序。
- 文章附件：支持浏览器上传（PDF、Office、压缩包、电子书等，禁止可执行文件）或填写网页链接，文件类附件强制下载。

**修复**
- `article.content_type` 长度 VARCHAR(8) 无法容纳 `collection`，扩至 VARCHAR(16)。
- 批量导入报错：后端已改用 `data.results[]`，但静态 JS 版本号未更新导致浏览器仍执行旧脚本，统一升级为 `?v=20261004`。

### 2026-10-03

**修复**
- `wheels/` 离线依赖不完整：Markdown 为源码包、版本与 `requirements.txt` 不一致、缺少 `annotated-doc`。补齐为 17 个完整 wheel，并在干净 Python 3.11 环境验证通过。

**文档与构建**
- 补充麒麟 V10 arm64 环境（Python 3.11 + 交叉下载 arm64 wheel）说明。
- 离线打包脚本补入 `requirements-extra.txt` 与 `wheels/`。

### 2026-10-02

**新增**
- 技术文章模块：Markdown 图文、Ctrl+V 粘贴/拖拽上传图片（20MB）、视频上传与在线播放（2GB，支持 Range 拖动进度）、Typora 上传令牌脚本。
- HTML / MHTML 导入：文档模式自动抽取正文、转存图片并做白名单清洗；网页应用模式以沙箱 iframe 运行单文件 HTML，并提供离线下载。
- 投稿员文章投稿流程：提交 → 待审核 → 管理员通过/驳回（附理由）；新账号首次进入“上传令牌”页自动生成 40 位令牌。
- 网址导航分类板块（`nav_category`）：后台自建/排序/显隐，前台按板块分区展示。
- 下载并发与限速：按 IP 限制并发（默认 8）、超限自动限速、单 IP 例外规则、活跃下载面板；nginx 另加每 IP 16 连接硬限制。
- 首页布局区块配置（`home_block`，七种区块类型 + 拖拽排序）；因展示效果问题暂未启用，配置能力保留。

**修复**
- 软件取消“上架”后仍在前台显示：编辑接口 `status` 默认值错误，已改为按表单值保存。
- Typora“上传所有图片”提示 `fail to parse result image path`：脚本返回相对路径，改为带站点地址的完整 URL。
- 首页右上角“i”按钮无响应：脚本被浏览器缓存，改为页面内联绑定并给静态资源加 `?v=20261002`。

**文档**
- 新增“部署方式三：源代码手动部署”，含环境清单、10 个步骤与常见问题排查表。

### 2026-10-01

**新增**
- 评论回复与管理员审核；后台用户管理、投稿审核；漏洞补丁管理板块。
- 角色权限（RBAC）与账号禁用；软件投稿状态与提交人字段。

**修复**
- 维护模式开启后前台无变化：原逻辑对已登录管理员绕过维护页。改为前台统一显示维护页，维护页为管理员提供“进入后台”入口。
- 容器健康检查由 `/` 改为 `/admin/login`，避免维护模式下首页 503 导致容器被误判为不健康。

### 初始版本（2026-09）

- 访客端：板块化软件展示、标签与关键字搜索、置顶/推荐、一个软件挂多个软件包分别下载、留言 + 图形验证码审核。
- 管理端：统计看板、软件与板块管理、评论审核、IP 黑名单、下载日志与 CSV 导出、操作审计、站点设置、`manage.py` 多管理员。
- 部署：Docker Compose（app + nginx + PostgreSQL 16 + 每日备份）、银河麒麟 V10 裸机 systemd 一键安装、SQLite / MySQL / PostgreSQL 三方言。
