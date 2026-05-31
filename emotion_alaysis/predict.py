from fastapi import FastAPI
from pydantic import BaseModel
import torch
import torch.nn as nn
import torch.nn.functional as F
from transformers import BertTokenizer, BertModel
import os

# --- 🧠 核心架构：必须与 train_pro.py 中的 TrinityNet 保持 100% 像素级一致 ---
class TrinityNet(nn.Module):
    def __init__(self):
        super(TrinityNet, self).__init__()
        self.bert = BertModel.from_pretrained("hfl/chinese-macbert-base")
        self.dropouts = nn.ModuleList([nn.Dropout(0.3) for _ in range(5)])
        # 🚀 关键：这里必须是 3，代表 Happy, Angry, Sad+Fear
        self.classifier = nn.Linear(768, 3) 

    def forward(self, input_ids, attention_mask):
        outputs = self.bert(input_ids=input_ids, attention_mask=attention_mask)
        pooled = outputs.pooler_output
        # 5次采样取平均，这是 V10.x 稳定性高的秘诀
        logits = sum([self.classifier(drop(pooled)) for drop in self.dropouts]) / 5
        return logits

def load_predictor():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"🧠 正在唤醒 Trinity 三情感大脑 ...")
    
    model = TrinityNet()
    
    # 🚀 路径修正：指向最新的三情感隔离区
    model_path = "Competition_Trinity_Final/trinity_model.pth"
    
    if os.path.exists(model_path):
        # 加载权重，map_location 确保在没有 GPU 的机器上也能跑
        model.load_state_dict(torch.load(model_path, map_location=device))
        print(f"✅ 成功加载三位一体权重: {model_path}")
    else:
        print(f"⚠️ 找不到权重！请确认文件在: {model_path}")
        return None, None, None

    model.to(device)
    model.eval() # 开启“考试模式”，停用 Dropout
    
    tokenizer = BertTokenizer.from_pretrained("hfl/chinese-macbert-base")
    return model, tokenizer, device

def run_visual_demo():
    model, tokenizer, device = load_predictor()
    if model is None: return

    # 🚀 标签修正：3 分类映射表
    label_map = {
        0: "😊 喜悦 (Happy)", 
        1: "💢 愤怒 (Angry)", 
        2: "😢/😨 悲伤/恐惧 (Sad+Fear)" 
    }
    
    print("\n" + "="*45)
    print("🌟 Trinity 实时情感监测引擎 V10.1")
    print("输入日记 ->  毫秒级响应 -> 查看情感分布")
    print("="*45 + "\n")

    while True:
        text = input("[#] 输入日记: ")
        if text.lower() in ['q', 'exit', 'quit']: break
        if not text.strip(): continue

        inputs = tokenizer(
            text, 
            return_tensors="pt", 
            max_length=256, 
            padding='max_length', 
            truncation=True
        ).to(device)

        with torch.no_grad():
            # 🚀 核心修复：直接获取 logits，不再需要解包元组
            logits = model(inputs['input_ids'], inputs['attention_mask'])
            
            probs = F.softmax(logits, dim=1).cpu().numpy()[0]
            pred_idx = probs.argmax()

        # 📊 视觉反馈：动态进度条展示
        print(f"\n✨ 核心判定: {label_map[pred_idx]}")
        print("-" * 35)
        for i, p in enumerate(probs):
            bar_len = int(p * 25)
            bar = "█" * bar_len + "░" * (25 - bar_len)
            print(f"{label_map[i][:6]}: {p*100:5.1f}% |{bar}|")
        print("-" * 35 + "\n")
app = FastAPI(title="Trinity API")

class DiaryRequest(BaseModel):
    content: str

# 提前在全局加载好模型，避免每次请求都重新加载
global_model, global_tokenizer, global_device = load_predictor()

@app.post("/api/v1/predict")
async def api_predict(request: DiaryRequest):
    label_map = {0: "Happy", 1: "Angry", 2: "Sad+Fear"}
    
    # 复用你原来的预处理逻辑
    inputs = global_tokenizer(
        request.content, return_tensors="pt", max_length=256, 
        padding='max_length', truncation=True
    ).to(global_device)

    with torch.no_grad():
        logits = global_model(inputs['input_ids'], inputs['attention_mask'])
        probs = torch.nn.functional.softmax(logits, dim=1).cpu().numpy()[0]
        pred_idx = probs.argmax()

    return {
        "sentiment": label_map[pred_idx], # 👈 这里改名了！
        "confidence": float(probs[pred_idx]),
        "probs": {
            "Happy": float(probs[0]), 
            "Angry": float(probs[1]), 
            "Sad_Fear": float(probs[2])
        }
    }

# 3. 修改最底部的启动逻辑
if __name__ == "__main__":
    import sys
    import uvicorn
    # 巧妙的“双栖”设计：如果带参数运行，就启动服务；否则跑原来的终端 Demo
    if len(sys.argv) > 1 and sys.argv[1] == "server":
        print("🚀 正在启动 Trinity 后端接口服务...")
        uvicorn.run(app, host="0.0.0.0", port=8000)
    else:
        run_visual_demo()