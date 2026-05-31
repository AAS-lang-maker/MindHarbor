import os
import base64
import io
import torch
import torch.nn as nn
import torch.nn.functional as F
import librosa
import numpy as np
from fastapi import FastAPI, File, UploadFile
from fastapi.responses import JSONResponse

app = FastAPI(
    title="语音情绪识别 API",
    description="基于 Mel-CNN 的语音情感分析服务",
    version="1.0.0"
)

# ================= 模型加载 =================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
CLASSES = ["happy", "sad", "angry"]
IDX2CLASS = {i: c for i, c in enumerate(CLASSES)}
CLASS_CN = {"happy": "开心", "sad": "悲伤", "angry": "愤怒"}

SAMPLE_RATE = 16000
FIXED_LENGTH = SAMPLE_RATE * 3
N_MELS = 128
N_FFT = 2048
HOP_LENGTH = 512

class EmotionCNN(nn.Module):
    def __init__(self, num_classes=3):
        super().__init__()
        self.conv1 = nn.Conv2d(1, 32, kernel_size=3, padding=1)
        self.bn1 = nn.BatchNorm2d(32)
        self.pool1 = nn.MaxPool2d(2, 2)
        self.conv2 = nn.Conv2d(32, 64, kernel_size=3, padding=1)
        self.bn2 = nn.BatchNorm2d(64)
        self.pool2 = nn.MaxPool2d(2, 2)
        self.conv3 = nn.Conv2d(64, 128, kernel_size=3, padding=1)
        self.bn3 = nn.BatchNorm2d(128)
        self.pool3 = nn.AdaptiveAvgPool2d((4, 4))
        self.fc1 = nn.Linear(128 * 4 * 4, 256)
        self.dropout = nn.Dropout(0.5)
        self.fc2 = nn.Linear(256, num_classes)
    def forward(self, x):
        x = self.pool1(F.relu(self.bn1(self.conv1(x))))
        x = self.pool2(F.relu(self.bn2(self.conv2(x))))
        x = self.pool3(F.relu(self.bn3(self.conv3(x))))
        x = x.view(x.size(0), -1)
        x = F.relu(self.fc1(x))
        x = self.dropout(x)
        return self.fc2(x)

model = EmotionCNN(len(CLASSES)).to(DEVICE)
model.load_state_dict(torch.load(os.path.join(BASE_DIR, "best_melcnn.pth"), map_location=DEVICE))
model.eval()

def preprocess(audio_bytes):
    audio, sr = librosa.load(io.BytesIO(audio_bytes), sr=SAMPLE_RATE)
    if len(audio) > FIXED_LENGTH:
        audio = audio[:FIXED_LENGTH]
    else:
        audio = np.pad(audio, (0, FIXED_LENGTH - len(audio)), mode='constant')
    mel = librosa.feature.melspectrogram(y=audio, sr=SAMPLE_RATE, n_mels=N_MELS, n_fft=N_FFT, hop_length=HOP_LENGTH)
    mel_db = librosa.power_to_db(mel, ref=np.max)
    mel_norm = (mel_db + 80) / 80
    return torch.tensor(mel_norm, dtype=torch.float32).unsqueeze(0).unsqueeze(0)

# ================= 接口 =================
@app.post("/predict/emotion", summary="上传音频预测情绪")
async def predict_emotion(file: UploadFile = File(..., description="wav音频文件")):
    """
    上传一段语音，返回情绪识别结果（开心/悲伤/愤怒）
    """
    try:
        audio_bytes = await file.read()
        input_tensor = preprocess(audio_bytes).to(DEVICE)
        with torch.no_grad():
            output = model(input_tensor)
            probs = F.softmax(output, dim=1)
            pred_idx = output.argmax(1).item()
        
        return {
            "code": 200,
            "data": {
                "emotion": IDX2CLASS[pred_idx],
                "emotion_cn": CLASS_CN[IDX2CLASS[pred_idx]],
                "confidence": round(probs[0][pred_idx].item(), 4),
                "probabilities": {CLASS_CN[IDX2CLASS[i]]: round(probs[0][i].item(), 4) for i in range(len(CLASSES))}
            }
        }
    except Exception as e:
        return JSONResponse(status_code=500, content={"code": 500, "msg": str(e)})

@app.get("/health", summary="健康检查")
async def health():
    """检查服务是否正常运行"""
    return {
        "status": "ok",
        "model": "emotion_melcnn",
        "device": str(DEVICE),
        "classes": CLASSES
    }

if __name__ == "__main__":
    import uvicorn
    print(f"模型已加载到 {DEVICE}")
    print("访问文档: http://localhost:5001/docs")
    uvicorn.run(app, host="0.0.0.0", port=5001)