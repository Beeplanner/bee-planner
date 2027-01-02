"""Create the private customer list (never put it in this repository).
usage: codes.py codes.xlsx 200 [link]"""
import secrets, sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
path, n, link = sys.argv[1], int(sys.argv[2]), sys.argv[3] if len(sys.argv) > 3 else '(الرابط)'
codes = set()
while len(codes) < n:
    c = ''.join(secrets.choice(ABC) for _ in range(16))
    codes.add('-'.join(c[i:i + 4] for i in range(0, 16, 4)))
wb = Workbook(); ws = wb.active; ws.title = 'الأكواد'; ws.sheet_view.rightToLeft = True
ws.append(['رابط التطبيق', link]); ws.append([])
ws.append(['الرقم', 'الكود', 'اسم الزبون', 'الهاتف', 'تاريخ البيع', 'الحالة', 'الرسالة الجاهزة (انسخها وابعثها)'])
for i, c in enumerate(sorted(codes, key=lambda _: secrets.randbelow(10**9)), 1):
    r = i + 3
    ws.append([i, c, None, None, None, 'فعّال',
        f'="مرحبا بيك في Bee Planner 🐝 الرابط: "&$B$1&" الكود تاعك: "&B{r}&" افتح الرابط ودخّل الكود. الكود مسجّل باسمك وخاص بيك وحدك، ما تشاركوش مع حد: كي يتسرّب يتحبس."'])
    ws.cell(r, 2).font = Font(name='Consolas', bold=True); ws.cell(r, 4).number_format = '@'; ws.cell(r, 5).number_format = 'dd/mm/yyyy'
for c in ws[3]:
    c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='24307A'); c.alignment = Alignment(horizontal='center', vertical='center')
ws['A1'].font = Font(bold=True); ws['B1'].fill = PatternFill('solid', fgColor='FFF1C2')
for k, w in zip('ABCDEFG', (13, 26, 22, 16, 14, 11, 95)): ws.column_dimensions[k].width = w
ws.freeze_panes = 'C4'
end = n + 3
dv = DataValidation(type='list', formula1='"فعّال,محبوس"', allow_blank=False); ws.add_data_validation(dv); dv.add(f'F4:F{end}')
ws.conditional_formatting.add(f'A4:F{end}', FormulaRule(formula=['$F4="محبوس"'], fill=PatternFill('solid', bgColor='F6C9C9'), stopIfTrue=True))
ws.conditional_formatting.add(f'A4:F{end}', FormulaRule(formula=['$C4<>""'], fill=PatternFill('solid', bgColor='D5F0DF')))
wb.save(path)
