"""身份证号离线校验：18 位格式、出生日期、行政区划前 6 位、GB 11643 校验码。

注意：离线校验只能确认号码「形式上合法」，无法确认号码是否真实属于本人；
真实身份核验需要对接公安人口库或第三方实名认证接口。
"""
import hashlib
import hmac
import re
from datetime import datetime

import config
from regions import REGION_CODES

_WEIGHTS = (7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2)
_CHECK_CODES = "10X98765432"


def normalize(value: str) -> str:
    return (value or "").strip().upper()


def validate(value: str):
    """返回错误提示；合法时返回 None。"""
    value = normalize(value)
    if not value:
        return "请填写身份证号"
    if not re.match(r"^\d{17}[\dX]$", value):
        return "身份证号应为 18 位：前 17 位为数字，最后一位为数字或 X"

    region = value[:6]
    if region not in REGION_CODES:
        return "身份证号前 6 位行政区划代码无效，请核对户籍所在地代码"

    birth = value[6:14]
    try:
        birth_date = datetime.strptime(birth, "%Y%m%d").date()
    except ValueError:
        return "身份证号中的出生日期不合法（第 7-14 位应为有效日期，如 19900101）"
    if birth_date.year < 1900 or birth_date > datetime.now().date():
        return "身份证号中的出生日期不在合理范围（1900-01-01 至今天）"

    checksum = sum(int(value[i]) * _WEIGHTS[i] for i in range(17)) % 11
    if value[17] != _CHECK_CODES[checksum]:
        return "身份证号校验码不正确，请重新核对（最后一位可能是 X）"
    return None


def mask(value: str) -> str:
    """脱敏展示：保留前 6 位地区码与后 4 位，中间 8 位隐藏。"""
    value = normalize(value)
    if len(value) != 18:
        return ""
    return value[:6] + "*" * 8 + value[-4:]


def digest(value: str) -> str:
    """身份证号不落明文，只存 HMAC 摘要用于查重与唯一约束。"""
    value = normalize(value)
    return hmac.new(
        config.SECRET_KEY.encode("utf-8"), ("idcard:" + value).encode("utf-8"), hashlib.sha256
    ).hexdigest()
