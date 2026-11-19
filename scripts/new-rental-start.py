from pathlib import Path
import base64
import hashlib
import lzma
import subprocess

# new-rental-start-v1: start-date month, 1-12 months, immediate occupancy.
DATA = """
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
8T8BVrHEZ/sCAAAAAARZWg==
"""
SHA256 = "3bb6214b2554c027b868a8796d77401b7dcebc63d2ad0a105aadfb5fce4ec205"
root = Path(__file__).resolve().parents[1]

try:
    patch = lzma.decompress(
        base64.b64decode("".join(DATA.split()), validate=True)
    )
except Exception:
    raise SystemExit(
        "程式內容不完整，請重新完整複製。尚未修改檔案。"
    )

if hashlib.sha256(patch).hexdigest() != SHA256:
    raise SystemExit("更新內容檢查失敗，尚未修改檔案。")

def apply(*args):
    return subprocess.run(
        ["git", "apply", "--whitespace=nowarn", *args, "-"],
        input=patch,
        cwd=root,
        capture_output=True
    )

check = apply("--check")

if check.returncode:
    if apply("--reverse", "--check").returncode == 0:
        print("新承租起始日與租期選單更新已套用。")
    else:
        print(check.stderr.decode("utf-8", errors="replace"))
        raise SystemExit(
            "版本有差異，尚未修改檔案。請提供上方錯誤訊息。"
        )
else:
    result = apply()
    if result.returncode:
        print(result.stderr.decode("utf-8", errors="replace"))
        raise SystemExit("更新未完成，請提供錯誤訊息。")
    print("新承租功能更新完成。本次不需部署 Firebase。")
