import json

# 直接使用你刚才给我的这个绝对路径
# 注意：路径前面的 r 字母一定要带上，它能防止 Windows 路径里的斜杠报错
file_path = r'C:\Users\Admin\Desktop\soulchat\catch_mdpcot.json'

try:
    with open(file_path, 'r', encoding='utf-8') as f:
        raw_data = json.load(f)
    print(f"📖 成功读取到数据，共有 {len(raw_data)} 条记录")
except FileNotFoundError:
    print(f"❌ 还是找不到文件，请确认路径是否正确：{file_path}")
    exit()

processed_data = []
for entry in raw_data:
    # 拼接：指南手册 + 用户指令
    instruction_with_system = f"{entry['system']}\n\n用户问题：{entry['instruction']}"
    processed_data.append({
        "instruction": instruction_with_system,
        "input": "", 
        "output": entry['output']
    })

# 保存为训练格式，放在你当前的 D:\project\soulchat 目录下
with open('train_ready_data.json', 'w', encoding='utf-8') as f:
    json.dump(processed_data, f, ensure_ascii=False, indent=2)

print("✅ 数据预处理完成！现在你可以运行 train_soulchat.py 了")