from pathlib import Path
from textwrap import indent


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise SystemExit(
            f"程式版本不符，未寫入檔案。請檢查：{old.strip().splitlines()[0]}"
        )
    return text.replace(old, new, 1)


root = Path.cwd()
api_path = root / "src/api.ts"
ui_path = root / "src/main.tsx"
manual_path = root / "src/manual-content.ts"
api = api_path.read_text(encoding="utf-8")
ui = ui_path.read_text(encoding="utf-8")
manual = manual_path.read_text(encoding="utf-8")

hint = "已匯入歷史 KPI 的月份仍可儲存異動，倉位及逐筆紀錄照常更新，月統計以 KPI 為準。"
if (
    'const kpiCounted = monthSnapshot.data()?.source !== "import";' in api
    and "const needsCountRollback =" in api
    and hint in ui
    and "撤銷符合條件的最後一筆異動會回復倉位" in manual
):
    raise SystemExit("已套用歷史 KPI 異動修正。")

api = replace_once(
    api,
    '''        if (
          monthSnapshot.data()?.source === "import"
        ) {
          throw new Error(
            "該月已有歷史 KPI，請先移除該月統計"
          );
        }''',
    '''        const kpiCounted = monthSnapshot.data()?.source !== "import";''',
)

event_start = api.index('    case "recordEvent":')
event_end = api.index('    case "removeActivity":', event_start)
event = api[event_start:event_end]
event = replace_once(
    event,
    "          activities,\n          exitReason, exitCategory,",
    """          activities,
          kpiCounted,
          exitReason, exitCategory,""",
)
month_start = event.index("        transaction.set(\n          eventMonthDoc,")
month_end = event.index("\n\n", month_start)
month_write = event[month_start:month_end]
event = replace_once(
    event,
    month_write,
    "        if (kpiCounted) {\n" + indent(month_write, "  ") + "\n        }",
)
api = api[:event_start] + event + api[event_end:]

api = replace_once(
    api,
    '''        const counted =
          ms.data()?.source === "live" &&
          Number.isInteger(count) &&
          count > 0;''',
    '''        const needsCountRollback =
          ms.data()?.source !== "import" && event.kpiCounted !== false;
        const counted =
          needsCountRollback &&
          ms.data()?.source === "live" &&
          Number.isInteger(count) &&
          count > 0;''',
)
api = replace_once(
    api,
    "if (isAdmin && (!last || !counted || !safeState)) {",
    "if (isAdmin && (!last || (needsCountRollback && !counted) || !safeState)) {",
)
api = replace_once(
    api,
    '''        if (ms.data()?.source === "import")
          throw new Error("該月已匯入歷史 KPI");

        if (
          !Number.isInteger(ms.data()?.[event.type]) ||
          ms.data()![event.type] < 1
        )''',
    "        if (needsCountRollback && !counted)",
)
api = replace_once(
    api,
    """        t.set(
          m,
          { [event.type]: (ms.data()?.[event.type] || 0) - 1 },
          { merge: true },
        );""",
    """        if (counted) {
          t.set(m, { [event.type]: count - 1 }, { merge: true });
        }""",
)

ui = replace_once(ui, "歷史 KPI 已結算的月份不能新增異動。", hint)

manual_changes = [
    (
        "倉位改為已出租，記錄新承租；一般異動受日期與歷史 KPI 月份限制。",
        "倉位改為已出租並保留新承租紀錄。該月已有歷史 KPI 時，月統計以 KPI 為準。",
    ),
    (
        "未勾選時，照一般續約登記；有活動時可複選。",
        "未勾選時，照一般續約登記；有活動時可複選。歷史 KPI 月份照常更新租期並保留續約紀錄，月統計以 KPI 為準。",
    ),
    (
        "倉位改為空倉，記錄退租原因與空倉起始日；一般異動受歷史 KPI 月份限制。",
        "倉位改為空倉，保留退租原因與空倉起始日。該月已有歷史 KPI 時，月統計以 KPI 為準。",
    ),
    (
        "異動紀錄點「撤銷」前，先核對倉位是否已有後續異動及該月是否匯入 KPI。",
        "在異動紀錄點「撤銷」前，先核對倉位是否已有後續異動。撤銷符合條件的最後一筆異動會回復倉位，已匯入的 KPI 保留原值。",
    ),
    (
        "承租筆數計入承租起始日所在月份，活動也依該月份選擇。",
        "活動依承租起始日所在月份選擇；該月沒有匯入 KPI 時，才累加即時承租筆數。",
    ),
    (
        "歷史KPI已結算月份及早於上一筆異動的日期仍不可新增。",
        "異動日期不得早於該倉位上一筆異動。",
    ),
    (
        "只計一筆承租，不在操作當月重複計數；手動輸入仍保留，租期與統計起始日須一致。",
        "已匯入 KPI 的月份以 KPI 為準，逐筆承租紀錄仍可查詢；租期開始日須與承租起始日一致。",
    ),
]
for old, new in manual_changes:
    manual = replace_once(manual, old, new)

for path, content in [(api_path, api), (ui_path, ui), (manual_path, manual)]:
    path.write_text(content, encoding="utf-8")

print("已更新新承租、續約、退租與撤銷的歷史 KPI 處理，以及操作手冊。")
