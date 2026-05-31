import torch
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from peft import PeftModel
from fastapi import FastAPI
from pydantic import BaseModel
import uvicorn
import sys

# ==========================================
# 模型加载（全局只加载一次）
# ==========================================
def load_trinity_model():
    print("🚀 正在唤醒 Trinity 引擎...")
    
    base_model_path = "C:/Users/Admin/Desktop/soulchat/Qwen2___5-7B-Instruct"
    lora_path = "C:/Users/Admin/Desktop/soulchat/SoulChat_Trinity_Final"
    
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
    
    print("✅ Trinity 引擎已就绪！")
    return model, tokenizer

# 全局加载
global_model, global_tokenizer = load_trinity_model()

# ==========================================
# FastAPI 接口定义
# ==========================================
app = FastAPI(title="Trinity SoulChat API")

class ChatRequest(BaseModel):
    message: str
    history: list = []  # 可选：传入历史对话

class ChatResponse(BaseModel):
    response: str
    history: list

@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """对话接口"""
    # 构建消息
    messages = request.history + [{"role": "user", "content": request.message}]
    
    # 编码
    text = global_tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
    inputs = global_tokenizer(text, return_tensors="pt", padding=True).to("cuda")
    
    # 生成
    with torch.no_grad():
        outputs = global_model.generate(
            input_ids=inputs["input_ids"],
            attention_mask=inputs["attention_mask"],
            max_new_tokens=512,
            temperature=0.7,
            top_p=0.9,
            do_sample=True,
            pad_token_id=global_tokenizer.pad_token_id,
        )
    
    # 解码
    response = global_tokenizer.decode(outputs[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
    
    # 更新历史
    new_history = messages + [{"role": "assistant", "content": response}]
    
    return ChatResponse(response=response, history=new_history)

@app.get("/")
async def root():
    return {"message": "Trinity SoulChat API 运行中", "docs": "/docs"}

# ==========================================
# 终端交互模式（带历史记忆）
# ==========================================
def run_terminal_chat():
    history = []
    print("✅ Trinity 引擎已就绪！输入 'quit' 退出，'clear' 清空记忆\n")
    
    while True:
        user_input = input("👤 你: ")
        
        if user_input.lower() in ['quit', 'exit', 'q']:
            print("👋 Trinity: 再见，照顾好自己！")
            break
        
        if user_input.lower() in ['clear', 'c']:
            history = []
            print("🧹 记忆已清空\n")
            continue
        
        if not user_input.strip():
            continue
        
        # 调用内部逻辑（复用相同代码）
        messages = history + [{"role": "user", "content": user_input}]
        text = global_tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = global_tokenizer(text, return_tensors="pt", padding=True).to("cuda")
        
        print("🤔 Trinity 思考中...")
        with torch.no_grad():
            outputs = global_model.generate(
                input_ids=inputs["input_ids"],
                attention_mask=inputs["attention_mask"],
                max_new_tokens=512,
                temperature=0.7,
                top_p=0.9,
                do_sample=True,
                pad_token_id=global_tokenizer.pad_token_id,
            )
        
        response = global_tokenizer.decode(outputs[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
        history = messages + [{"role": "assistant", "content": response}]
        
        print(f"💬 Trinity: {response}\n")

# ==========================================
# 启动逻辑：双栖模式
# ==========================================
if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "server":
        # API 模式
        print("🚀 正在启动 Trinity API 服务...")
        uvicorn.run(app, host="0.0.0.0", port=8001)
    else:
        # 终端交互模式
        run_terminal_chat()