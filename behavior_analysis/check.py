import os
import torch
import torch.nn as nn
import pandas as pd
import numpy as np
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import train_test_split
from tqdm import tqdm

# ================= 配置 =================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "dataset", "WISDM_ar_v1.1", "WISDM_ar_v1.1_raw.txt")

BATCH_SIZE = 32
EPOCHS = 100
LR = 1e-3
SEQ_LEN = 20
FEATURE_DIM = 3
HIDDEN_DIM = 128
NUM_CLASSES = 6
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

ACTIVITY_MAP = {
    'Walking': 0, 'Jogging': 1, 'Upstairs': 2,
    'Downstairs': 3, 'Sitting': 4, 'Standing': 5
}
IDX2CLASS = {v: k for k, v in ACTIVITY_MAP.items()}

print(f"设备: {DEVICE}")
print(f"类别: {list(ACTIVITY_MAP.keys())}")

# ================= 数据集 =================
class WisdmDataset(Dataset):
    def __init__(self, df, seq_len=20):
        self.seq_len = seq_len
        self.users = df['user_id'].unique()
        self.sequences = []
        self.labels = []
        
        for user in self.users:
            user_df = df[df['user_id'] == user].sort_values('timestamp').reset_index(drop=True)
            features = user_df[['x', 'y', 'z']].values.astype(np.float32)
            labels = user_df['label'].values
            
            for i in range(len(features) - seq_len):
                seq = features[i : i + seq_len]
                self.sequences.append(seq)
                self.labels.append(labels[i + seq_len - 1])
        
    def __len__(self):
        return len(self.sequences)
    
    def __getitem__(self, idx):
        return torch.tensor(self.sequences[idx]), torch.tensor(self.labels[idx])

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
            nn.Linear(hidden_dim, 64),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(64, num_classes)
        )
        
    def forward(self, x):
        lstm_out, _ = self.lstm(x)
        context, _ = self.attention(lstm_out)
        return self.classifier(context)

# ================= 加载数据（核心修复） =================
print("正在读取 WISDM 数据...")

data_rows = []
with open(CSV_PATH, 'r', encoding='utf-8') as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        # 去掉末尾可能存在的分号
        line = line.rstrip(';')
        parts = line.split(',')
        if len(parts) != 6:
            continue
        try:
            user_id = int(parts[0])
            activity = parts[1].strip()
            timestamp = int(parts[2])
            x = float(parts[3])
            y = float(parts[4])
            z = float(parts[5])
            if activity in ACTIVITY_MAP:
                data_rows.append([user_id, activity, timestamp, x, y, z])
        except:
            continue

df = pd.DataFrame(data_rows, columns=['user_id', 'activity', 'timestamp', 'x', 'y', 'z'])
df['label'] = df['activity'].map(ACTIVITY_MAP)

print(f"总记录数: {len(df)}")
print(f"用户数: {df['user_id'].nunique()}")
print(f"各类别分布:\n{df['activity'].value_counts()}")

if len(df) == 0:
    raise ValueError("数据读取失败，记录数为0")

# 按用户划分
unique_users = df['user_id'].unique()
train_users, val_users = train_test_split(unique_users, test_size=0.2, random_state=42)

train_df = df[df['user_id'].isin(train_users)]
val_df = df[df['user_id'].isin(val_users)]

print(f"训练用户: {len(train_users)} 位, 验证用户: {len(val_users)} 位")

train_ds = WisdmDataset(train_df, SEQ_LEN)
val_ds = WisdmDataset(val_df, SEQ_LEN)

train_loader = DataLoader(train_ds, batch_size=BATCH_SIZE, shuffle=True)
val_loader = DataLoader(val_ds, batch_size=BATCH_SIZE, shuffle=False)

print(f"训练样本: {len(train_ds)}, 验证样本: {len(val_ds)}")

# ================= 训练 =================
model = LSTM_Attention_Classifier(FEATURE_DIM, HIDDEN_DIM, NUM_CLASSES).to(DEVICE)
criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=LR)
scheduler = torch.optim.lr_scheduler.StepLR(optimizer, step_size=30, gamma=0.5)

best_acc = 0
patience = 15
no_improve = 0

for epoch in range(EPOCHS):
    model.train()
    total_loss = 0
    correct = 0
    total = 0
    
    for seqs, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{EPOCHS}"):
        seqs, labels = seqs.to(DEVICE), labels.to(DEVICE)
        
        optimizer.zero_grad()
        outputs = model(seqs)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        
        total_loss += loss.item()
        correct += (outputs.argmax(1) == labels).sum().item()
        total += labels.size(0)
    
    scheduler.step()
    acc = correct / total
    
    model.eval()
    val_correct = 0
    val_total = 0
    val_class_correct = {i: 0 for i in range(NUM_CLASSES)}
    val_class_total = {i: 0 for i in range(NUM_CLASSES)}
    
    with torch.no_grad():
        for seqs, labels in val_loader:
            seqs, labels = seqs.to(DEVICE), labels.to(DEVICE)
            outputs = model(seqs)
            preds = outputs.argmax(1)
            val_correct += (preds == labels).sum().item()
            val_total += labels.size(0)
            for p, l in zip(preds, labels):
                val_class_correct[l.item()] += (p == l).item()
                val_class_total[l.item()] += 1
    
    val_acc = val_correct / val_total
    
    print(f"\nEpoch {epoch+1}: Loss={total_loss/len(train_loader):.4f}, Train Acc={acc:.4f}, Val Acc={val_acc:.4f}")
    print("  验证集各类准确率:")
    for i in range(NUM_CLASSES):
        if val_class_total[i] > 0:
            print(f"    {IDX2CLASS[i]}: {val_class_correct[i]/val_class_total[i]:.4f}")
    
    if val_acc > best_acc:
        best_acc = val_acc
        torch.save(model.state_dict(), os.path.join(BASE_DIR, "best_behavior_model.pth"))
        print(f">>> 新最佳模型！Val Acc={val_acc:.4f}，已保存")
        no_improve = 0
    else:
        no_improve += 1
        if no_improve >= patience:
            print(f">>> 早停：{patience}个epoch无提升")
            break

print(f"\n训练完成！最佳验证准确率: {best_acc:.4f}")
print(f"模型保存在: {os.path.join(BASE_DIR, 'best_behavior_model.pth')}")