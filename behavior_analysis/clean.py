import os

base = os.path.dirname(os.path.abspath(__file__))
src = os.path.join(base, "dataset", "WISDM_ar_v1.1", "WISDM_ar_v1.1_raw.txt")
dst = os.path.join(base, "wisdm_clean.csv")

count = 0
skipped = 0
with open(src, 'r', encoding='utf-8') as f_in, open(dst, 'w', encoding='utf-8') as f_out:
    f_out.write("user_id,activity,timestamp,x,y,z\n")
    for line in f_in:
        line = line.strip().rstrip(';')
        if not line:
            continue
        parts = line.split(',')
        if len(parts) != 6:
            skipped += 1
            continue
        f_out.write(','.join(parts) + '\n')
        count += 1

print(f"清洗完成：有效行 {count}，跳过 {skipped}")
print(f"输出：{dst}")