import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from peft import PeftModel

# 路径
base_model_path = r"C:\Users\Admin\Desktop\soulchat\Qwen2___5-7B-Instruct"
lora_path = r"C:\Users\Admin\Desktop\soulchat\SoulChat_Trinity_Final"

print("🚀 正在唤醒 Trinity 引擎...")
bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True,
    bnb_4bit_quant_type="nf4",
)

base_model = AutoModelForCausalLM.from_pretrained(
    base_model_path,
    quantization_config=bnb_config,
    device_map="auto",
    trust_remote_code=True
)

model = PeftModel.from_pretrained(base_model, lora_path)
tokenizer = AutoTokenizer.from_pretrained(base_model_path, trust_remote_code=True)

if tokenizer.pad_token is None:
    tokenizer.pad_token = tokenizer.eos_token

print("✅ Trinity 引擎已就绪！输入 'quit' 退出，输入 'clear' 清空记忆\n")

# 对话历史
history = []

# 交互循环
while True:
    user_input = input("👤 你: ")
    
    # 退出
    if user_input.lower() in ['quit', 'exit', '退出', 'q']:
        print("👋 Trinity: 再见，照顾好自己！")
        break
    
    # 清空记忆
    if user_input.lower() in ['clear', '清空', 'c']:
        history = []
        print("🧹 记忆已清空\n")
        continue
    
    # 空输入跳过
    if not user_input.strip():
        continue
    
    # 添加用户消息到历史
    history.append({"role": "user", "content": user_input})
    
    # 构建对话（保留最近 10 轮，防止超长）
    messages = history[-10:]
    text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    
    # 编码
    inputs = tokenizer(text, return_tensors="pt", padding=True).to("cuda")
    
    # 生成
    print("🤔 Trinity 思考中...")
    with torch.no_grad():
        outputs = model.generate(
            input_ids=inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=512,
            temperature=0.7,
            top_p=0.9,
            do_sample=True,
            pad_token_id=tokenizer.pad_token_id,
        )
    
    # 解码
    response = tokenizer.decode(outputs[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
    
    # 添加助手回复到历史
    history.append({"role": "assistant", "content": response})
    
    print(f"💬 Trinity: {response}\n")