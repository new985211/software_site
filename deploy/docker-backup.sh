#!/bin/sh
# 容器内每日数据库备份：pg_dump -> gzip 到 /backup，按 BACKUP_KEEP_DAYS 保留份数
KEEP="${BACKUP_KEEP_DAYS:-7}"
INTERVAL="${BACKUP_INTERVAL:-86400}"

mkdir -p /backup

while :; do
    stamp=$(date +%F_%H%M%S)
    raw="/backup/site-${stamp}.sql"
    # 先落明文再 gzip：管道会吞掉 pg_dump 的退出码，直接写文件才能判断成败
    if pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" \
            --no-owner --no-privileges -f "$raw" 2>/tmp/dump.err; then
        gzip -f "$raw"
        echo "[backup] ${stamp} 完成 -> ${raw}.gz ($(stat -c%s "${raw}.gz") bytes)"
    else
        echo "[backup] ${stamp} 失败：$(tail -n1 /tmp/dump.err)"
        rm -f "$raw"
    fi

    ls -1t /backup/site-*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
        echo "[backup] 清理过期备份 $old"
        rm -f "$old"
    done

    sleep "$INTERVAL"
done
