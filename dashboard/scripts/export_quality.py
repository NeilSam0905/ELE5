"""Export the cleaning log (rules, removed rows, fixed values, exceptions) from the cleaned
workbook into a JSON file the dashboard can import.

Usage: python export_quality.py <workbook.xlsx> <out.json>
"""
import json
import sys
import openpyxl


def as_int(v):
    return int(v) if isinstance(v, (int, float)) else v


def main(src: str, out: str) -> None:
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)

    # Rules: rows until the "Type key" note; then the Species Group lookup table.
    rules, lookup, in_lookup = [], [], False
    for row in list(wb["Rules"].iter_rows(values_only=True))[1:]:
        vals = [c for c in row if c is not None]
        if not vals:
            continue
        first = str(vals[0])
        if first.startswith("Species Group lookup"):
            in_lookup = True
            continue
        if in_lookup:
            if first != "Species Group" and len(vals) >= 2:
                lookup.append({"group": vals[0], "species": vals[1]})
            continue
        if first.startswith("R") and first[1:].isdigit():
            rules.append({
                "id": first,
                "type": row[1],
                "rule": row[2],
                "columns": row[3],
                "check": row[4],
                "fix": row[5],
                "affected": as_int(row[6]) if row[6] is not None else None,
            })

    removed = []
    for r in list(wb["Removed_Rows"].iter_rows(values_only=True))[1:]:
        if not r or r[0] is None:
            continue
        removed.append({
            "rawRow": as_int(r[0]), "keptRow": as_int(r[1]), "rule": r[2], "reason": r[3],
            "plantingId": r[4], "date": r[5], "site": r[6], "region": r[7],
            "species": r[10], "planted": as_int(r[11]),
        })

    fixed = []
    for r in list(wb["Fixed_Values"].iter_rows(values_only=True))[1:]:
        if not r or r[0] is None:
            continue
        fixed.append({
            "plantingId": r[0], "rawRow": as_int(r[1]), "column": r[2],
            "oldValue": "" if r[3] is None else str(r[3]), "newValue": "" if r[4] is None else str(r[4]),
            "problem": r[5], "rule": r[6],
        })

    exceptions = []
    for r in list(wb["Exceptions"].iter_rows(values_only=True))[1:]:
        if r and any(c is not None for c in r):
            exceptions.append({"source": r[0], "plantingId": r[1], "auditId": r[2], "rule": r[3], "reason": r[4]})

    recon = {}
    for r in wb["Reconciliation"].iter_rows(values_only=True):
        if r and r[0] and r[1] is not None:
            recon[str(r[0])] = as_int(r[1])

    data = {
        "reconciliation": {
            "raw": recon.get("Raw rows in Plantings.csv"),
            "clean": recon.get("Clean rows (Clean_Plantings)"),
            "removed": recon.get("Removed rows (Removed_Rows)"),
            "exceptions": recon.get("Exception rows (Exceptions)"),
        },
        "rules": rules,
        "speciesLookup": lookup,
        "removed": removed,
        "fixed": fixed,
        "exceptions": exceptions,
    }
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"rules={len(rules)} lookup={len(lookup)} removed={len(removed)} fixed={len(fixed)} "
          f"exceptions={len(exceptions)} recon={data['reconciliation']}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
