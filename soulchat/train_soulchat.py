import torch
import gc
from unsloth import FastLanguageModel
from trl import SFTTrainer
from transformers import TrainingArguments
from datasets import load_dataset

# ==========================================
# 0. 物理级显存清理
# ==========================================
torch.cuda.empty_cache()
gc.collect()

max_seq_length = 2048 

# ==========================================
# 1. 加载 7B 模型 (死锁绝对路径)
# ==========================================
model, tokenizer = FastLanguageModel.from_pretrained(
    model_name = r"C:\Users\Admin\Desktop\soulchat\Qwen2___5-7B-Instruct", 
    max_seq_length = max_seq_length,
    load_in_4bit = True, 
)

# ==========================================
# 2. LoRA 满血版微调参数 
# ==========================================
model = FastLanguageModel.get_peft_model(
    model,
    r = 16, 
    target_modules = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"], 
    lora_alpha = 16,
    lora_dropout = 0,
    use_gradient_checkpointing = "unsloth",
)

# ==========================================
# 3. 数据处理 (静态预处理，免疫对齐 Bug)
# ==========================================
dataset = load_dataset("json", data_files=r"C:\Users\Admin\Desktop\soulchat\train_ready_data.json", split="train")

def map_format(examples):
    texts = []
    for instruction, output in zip(examples['instruction'], examples['output']):
        text = f"<|im_start|>user\n{instruction}<|im_end|>\n<|im_start|>assistant\n{output}<|im_end|>"
        texts.append(text)
    return {"text": texts}

dataset = dataset.map(map_format, batched=True)

# ==========================================
# 4. 配置防爆炼丹炉
# ==========================================
trainer = SFTTrainer(
    model = model,
    tokenizer = tokenizer,
    train_dataset = dataset,
    dataset_text_field = "text", 
    max_seq_length = max_seq_length,
    dataset_num_proc = 2, 
    args = TrainingArguments(
        per_device_train_batch_size = 1, # 锁死单次喂食量，保证不爆显存
        gradient_accumulation_steps = 8, 
        warmup_steps = 10,
        max_steps = 60, 
        learning_rate = 2e-4,
        fp16 = not torch.cuda.is_bf16_supported(),
        bf16 = torch.cuda.is_bf16_supported(),
        logging_steps = 1,
        output_dir = r"C:\Users\Admin\Desktop\soulchat\SoulChat_Checkpoints",
        optim = "paged_adamw_8bit", # 开启系统内存分页
        report_to = "none", 
    ),
)

# ==========================================
# 5. 点火起飞
# ==========================================
print("🚀 5070 Ti 7B 终极版启动！路径已锁定，准备炼丹...")
trainer.train()

# ==========================================
# 6. 保存成果
# ==========================================
save_path = r"C:\Users\Admin\Desktop\soulchat\SoulChat_Trinity_Final"
model.save_pretrained(save_path)
tokenizer.save_pretrained(save_path)
print(f"✨ 训练圆满完成！Trinity大脑已稳固封存于 {save_path}")