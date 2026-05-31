import torch
from torch.utils.data import Dataset
import pandas as pd
import numpy as np

class EmotionDataset(Dataset):
    def __init__(self, csv_path, tokenizer, max_len=256): # 🚀 默认设为 256，匹配 V6.3
        # 1. 读取数据
        self.df = pd.read_csv(csv_path)
        
        # 2. 自动兼容表头：自动识别 'review' 或 'text'
        self.text_col = 'review' if 'review' in self.df.columns else 'text'
        
        # 3. 剔除空行并重置索引
        self.df = self.df.dropna(subset=[self.text_col, 'label']).reset_index(drop=True)
        
        # 4. 🚀 关键优化：将标签提取为 numpy 数组，供 Sampler 快速调用
        self.labels = self.df['label'].values.astype(int)
        
        self.tokenizer = tokenizer
        self.max_len = max_len

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        # 强制转换为字符串，防止特殊字符导致出错
        text = str(self.df.iloc[idx][self.text_col])
        label = self.labels[idx]
        
        encoding = self.tokenizer.encode_plus(
            text,
            add_special_tokens=True,
            max_length=self.max_len,
            padding='max_length',
            truncation=True,
            return_tensors='pt'
        )
        
        return {
            'input_ids': encoding['input_ids'].flatten(),
            'attention_mask': encoding['attention_mask'].flatten(),
            'labels': torch.tensor(label, dtype=torch.long)
        }