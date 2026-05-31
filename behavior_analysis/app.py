import os
import torch
import torch.nn as nn
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel
from typing import List, Dict

app = FastAPI(
    title="数字表型分析 API",
    description="基于 LSTM+Attention 的用户行为序列分析服务",
    version="1.0.0"
)

# ================= 模型加载 =================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

ACTIVITY_MAP = {
    'Walking': 0, 'Jogging': 1, 'Upstairs': 2,
    'Downstairs': 3, 'Sitting': 4, 'Standing': 5
}
IDX2CLASS = {v: k for k, v in ACTIVITY_MAP.items()}

class Attention(nn.Module):
    def __init__(self, hidden_dim):
        super().__init__()
        self.attn = nn.Linear(hidden_dim, 1)
    def forward(self, lstm_output):
        weights = torch.softmax(self.attn(lstm_output).squeeze(-1), dim=1)
        context = torch.bmm(weights.unsqueeze(1), lstm_output).squeeze(1)
        return context, weights

class LSTM_Attention_Classifier(nn.Module):
    def __init__(self, input_dim, hidden_dim, num_classes, num_layers=2):
        super().__init__()
        self.lstm = nn.LSTM(input_dim, hidden_dim, num_layers,
                           batch_first=True, dropout=0.3, bidirectional=False)
        self.attention = Attention(hidden_dim)
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim, 64), nn.ReLU(), nn.Dropout(0.3),
            nn.Linear(64, num_classes)
        )
    def forward(self, x):
        lstm_out, _ = self.lstm(x)
        context, _ = self.attention(lstm_out)
        return self.classifier(context)

model = LSTM_Attention_Classifier(3, 128, 6).to(DEVICE)
model.load_state_dict(torch.load(os.path.join(BASE_DIR, "best_behavior_model.pth"), map_location=DEVICE))
model.eval()

# ================= 请求体定义 =================
class BehaviorRequest(BaseModel):
    sequence: List[List[float]]  # 20条 x 3维，如 [[x1,y1,z1], [x2,y2,z2], ...]

# ================= 接口 =================
@app.post("/predict/behavior", summary="上传行为序列预测表型")
async def predict_behavior(body: BehaviorRequest):
    """
    接收用户最近20条行为记录（每条[x, y, z]），返回行为表型分类结果
    """
    try:
        seq = body.sequence
        if len(seq) != 20:
            return {"code": 400, "msg": f"需要20条行为记录，当前{len(seq)}条"}
        
        tensor = torch.tensor([seq], dtype=torch.float32).to(DEVICE)
        with torch.no_grad():
            output = model(tensor)
            probs = torch.softmax(output, dim=1)
            pred_idx = output.argmax(1).item()
        
        return {
            "code": 200,
            "data": {
                "activity": IDX2CLASS[pred_idx],
                "confidence": round(probs[0][pred_idx].item(), 4),
                "probabilities": {IDX2CLASS[i]: round(probs[0][i].item(), 4) for i in range(6)}
            }
        }
    except Exception as e:
        return {"code": 500, "msg": str(e)}

@app.get("/health", summary="健康检查")
async def health():
    """检查服务是否正常运行"""
    return {
        "status": "ok",
        "model": "behavior_lstm",
        "device": str(DEVICE),
        "classes": list(IDX2CLASS.values())
    }

if __name__ == "__main__":
    import uvicorn
    print(f"模型已加载到 {DEVICE}")
    print("访问文档: http://localhost:5002/docs")
    uvicorn.run(app, host="0.0.0.0", port=5002)