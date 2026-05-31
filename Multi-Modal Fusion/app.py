import os
import torch
import torch.nn as nn
from fastapi import FastAPI
from pydantic import BaseModel
import numpy as np

app = FastAPI(title="风险评估 API", description="基于CMU-MOSEI真实多模态数据训练的Transformer融合模型", version="1.0.0")
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

RISK_NAMES = {0: "低风险", 1: "中低风险", 2: "中风险", 3: "高风险"}

class RiskTransformer(nn.Module):
    def __init__(self, input_dim=64, num_classes=4):
        super().__init__()
        self.input_norm = nn.LayerNorm(input_dim)
        encoder_layer = nn.TransformerEncoderLayer(d_model=input_dim, nhead=4, dim_feedforward=256, batch_first=True, dropout=0.1)
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=2)
        self.output_norm = nn.LayerNorm(input_dim)
        self.classifier = nn.Sequential(nn.Linear(input_dim, 64), nn.ReLU(), nn.Dropout(0.3), nn.Linear(64, num_classes))
    def forward(self, x, mask=None):
        x = self.input_norm(x)
        if mask is not None:
            x = self.transformer(x, src_key_padding_mask=~mask)
        else:
            x = self.transformer(x)
        x = self.output_norm(x)
        if mask is not None:
            x = (x * mask.unsqueeze(-1).float()).sum(dim=1) / (mask.sum(dim=1, keepdim=True).float() + 1e-8)
        else:
            x = x.mean(dim=1)
        return self.classifier(x)

model = RiskTransformer(64, 4).to(DEVICE)
model.load_state_dict(torch.load(os.path.join(BASE_DIR, "best_risk_model.pth"), map_location=DEVICE))
model.eval()

class RiskRequest(BaseModel):
    feature: list  # 64维特征向量，如 [0.1, -0.2, ..., 64个]

@app.post("/predict/risk", summary="多模态风险评估")
async def predict_risk(body: RiskRequest):
    try:
        feat = np.array(body.feature, dtype=np.float32).reshape(1, -1)  # [1, 64]
        tensor = torch.tensor(feat, dtype=torch.float32).unsqueeze(0).to(DEVICE)  # [1, 1, 64]
        mask = torch.ones(1, 1, dtype=torch.bool).to(DEVICE)
        
        with torch.no_grad():
            output = model(tensor, mask)
            probs = torch.softmax(output, dim=1)
            pred = output.argmax(1).item()
        
        return {
            "code": 200,
            "data": {
                "risk_level": pred,
                "risk_cn": RISK_NAMES[pred],
                "confidence": round(probs[0][pred].item(), 4),
                "all_probs": {RISK_NAMES[i]: round(probs[0][i].item(), 4) for i in range(4)}
            }
        }
    except Exception as e:
        return {"code": 500, "msg": str(e)}

@app.get("/health")
async def health():
    return {"status": "ok", "model": "risk_transformer", "dataset": "CMU-MOSEI"}

if __name__ == "__main__":
    import uvicorn
    print("文档: http://localhost:5003/docs")
    uvicorn.run(app, host="0.0.0.0", port=5003)