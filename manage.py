#!/usr/bin/env python3
"""管理员账号管理工具：add-admin / list-admin / del-admin / set-password"""
import argparse
import secrets

import auth
import db


def cmd_add_admin(args):
    password = args.password or secrets.token_urlsafe(9)
    with db.get_db() as conn:
        exists = conn.execute("SELECT 1 FROM admin WHERE username = ?", (args.username,)).fetchone()
        if exists:
            raise SystemExit(f"账号 {args.username} 已存在，请用 set-password 修改密码")
        conn.execute(
            "INSERT INTO admin (username, password_hash, role, created_at) VALUES (?, ?, ?, ?)",
            (args.username, auth.hash_password(password), args.role, db.now_str()),
        )
    print(f"已添加账号: {args.username}（角色 {args.role}）")
    if not args.password:
        print(f"随机密码: {password}  （请立即转交本人并提醒其登录后修改）")


def cmd_list_admin(args):
    with db.get_db() as conn:
        rows = conn.execute("SELECT id, username, role, disabled, created_at FROM admin ORDER BY id").fetchall()
    if not rows:
        print("没有账号")
        return
    for r in rows:
        state = "已停用" if r["disabled"] else "正常"
        print(f"{r['id']:>3}  {r['username']:<20} {r['role']:<10} {state} 创建于 {r['created_at']}")


def cmd_del_admin(args):
    with db.get_db() as conn:
        n = conn.execute("SELECT COUNT(*) AS n FROM admin").fetchone()["n"]
        if n <= 1:
            raise SystemExit("至少保留一个管理员，无法删除")
        cur = conn.execute("DELETE FROM admin WHERE username = ?", (args.username,))
        if cur.rowcount == 0:
            raise SystemExit(f"管理员 {args.username} 不存在")
        conn.execute(
            "DELETE FROM session WHERE admin_id NOT IN (SELECT id FROM admin)"
        )
    print(f"已删除管理员: {args.username}")


def cmd_set_password(args):
    password = args.password or secrets.token_urlsafe(9)
    with db.get_db() as conn:
        cur = conn.execute(
            "UPDATE admin SET password_hash = ? WHERE username = ?",
            (auth.hash_password(password), args.username),
        )
        if cur.rowcount == 0:
            raise SystemExit(f"管理员 {args.username} 不存在")
        conn.execute(
            "DELETE FROM session WHERE admin_id = (SELECT id FROM admin WHERE username = ?)",
            (args.username,),
        )
    print(f"已重置 {args.username} 的密码" + ("" if args.password else f": {password}"))


def main():
    db.init_db()
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("add-admin", help="添加账号（不指定密码则生成随机密码）")
    a.add_argument("username")
    a.add_argument("password", nargs="?", help="可选，至少6位")
    a.add_argument("--role", choices=["admin", "uploader"], default="admin",
                   help="admin=管理员（默认），uploader=投稿员（仅可提交软件/漏洞补丁）")
    a.set_defaults(func=cmd_add_admin)

    sub.add_parser("list-admin", help="列出所有管理员").set_defaults(func=cmd_list_admin)

    d = sub.add_parser("del-admin", help="删除管理员（至少保留一个）")
    d.add_argument("username")
    d.set_defaults(func=cmd_del_admin)

    s = sub.add_parser("set-password", help="重置某管理员密码（不指定则生成随机密码）")
    s.add_argument("username")
    s.add_argument("password", nargs="?")
    s.set_defaults(func=cmd_set_password)

    args = p.parse_args()
    if getattr(args, "password", None) and len(args.password) < 6:
        raise SystemExit("密码至少 6 位")
    args.func(args)


if __name__ == "__main__":
    main()
