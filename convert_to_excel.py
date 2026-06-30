import pandas as pd

# Read all tables from the HTML report
tables = pd.read_html("summary.html")

# Write each table into Excel (multiple sheets)
with pd.ExcelWriter("k6_report.xlsx") as writer:
    for i, table in enumerate(tables):
        table.to_excel(writer, sheet_name=f"Sheet{i+1}", index=False)

print("✅ Excel report generated: k6_report.xlsx")