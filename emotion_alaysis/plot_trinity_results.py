import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import roc_curve, auc, confusion_matrix, precision_recall_curve, f1_score
from sklearn.preprocessing import label_binarize
import os

# 🚀 指向你现在的比赛文件夹
OUTPUT_DIR = "Competition_Trinity_Final"
sns.set_theme(style="whitegrid", palette="muted")
plt.rcParams['figure.figsize'] = (16, 12)
plt.rcParams['font.sans-serif'] = ['Arial', 'sans-serif'] # 确保美感

def plot_dashboard():
    log_csv = os.path.join(OUTPUT_DIR, "trinity_log.csv")
    eval_npz = os.path.join(OUTPUT_DIR, "trinity_eval.npz")
    labels, colors = ["Happy", "Angry", "Sad+Fear"], ['#2E7D32', '#D32F2F', '#1976D2']

    # 1. 加载训练日志 (trinity_log.csv)
    df_log = pd.read_csv(log_csv)
    
    # 2. 加载最终评估数据 (trinity_eval.npz)
    data = np.load(eval_npz, allow_pickle=True)
    y_true, y_probs = data['y_true'], data['y_probs']
    y_pred = y_probs.argmax(1)
    
    # Binarize labels for ROC/PR curves
    y_true_bin = label_binarize(y_true, classes=[0, 1, 2])

    # 🚀 创建全家桶仪表盘 (Dashboard)
    fig, axs = plt.subplots(3, 2)
    fig.suptitle("TRINITY EMOTION CLASSIFIER (3-Class) - Competition Final Summary", fontsize=18, fontweight='bold', y=0.98)

    # --- TOP ROW: 训练监控图 (Loss & Performance) ---
    # 📉 Subplot 1: LOSS
    axs[0, 0].plot(df_log['epoch'], df_log['loss'], label='R-Drop Train Loss', color='#D32F2F', lw=2.5)
    axs[0, 0].set_title("Training Loss Convergence", fontsize=14); axs[0, 0].set_xlabel("Epochs"); axs[0, 0].set_ylabel("Loss Value")
    axs[0, 0].legend()

    # 📈 Subplot 2: PERFORMANCE (Macro-F1 & Accuracy)
    axs[0, 1].plot(df_log['epoch'], df_log['val_f1'], marker='o', color='#1976D2', lw=2.5, label='Macro-F1 (Target >0.6)')
    # axs[0, 1].plot(df_log['epoch'], df_log['val_acc'], color='g', alpha=0.5, label='Overall Accuracy') # 如果你在log里存了Acc
    axs[0, 1].axhline(y=0.6, color='g', linestyle='--', alpha=0.5)
    axs[0, 1].set_title("Performance Growth (Macro-F1 Score)", fontsize=14); axs[0, 1].set_xlabel("Epochs"); axs[0, 1].set_ylabel("F1 Score")
    axs[0, 1].legend()

    # --- MIDDLE ROW: 评估核心图 (ROC & PR) ---
    # 📈 Subplot 3: ROC CURVE (RECEIVER OPERATING CHARACTERISTIC) - *Explicit Request*
    for i in range(3):
        fpr, tpr, _ = roc_curve(y_true_bin[:, i], y_probs[:, i])
        axs[1, 0].plot(fpr, tpr, color=colors[i], lw=3, label=f'{labels[i]} (AUC = {auc(fpr, tpr):.3f})')
    axs[1, 0].plot([0, 1], [0, 1], 'k--', alpha=0.5, label="Random Guess (AUC=0.5)")
    axs[1, 0].set_title("Multi-Class ROC Performance", fontsize=14); axs[1, 0].set_xlabel("False Positive Rate"); axs[1, 0].set_ylabel("True Positive Rate")
    axs[1, 0].legend(loc="lower right")

    # 📈 Subplot 4: CONFUSION MATRIX (NORMALIZED)
    cm = confusion_matrix(y_true, y_pred)
    cm_perc = cm.astype('float') / (cm.sum(axis=1)[:, np.newaxis] + 1e-9)
    sns.heatmap(cm_perc, annot=True, fmt='.1%', cmap='Blues', xticklabels=labels, yticklabels=labels, ax=axs[1, 1], cbar=False, annot_kws={"size": 14, "weight": "bold"})
    axs[1, 1].set_title("Prediction Confusion Matrix", fontsize=14); axs[1, 1].set_xlabel("Predicted Emotion"); axs[1, 1].set_ylabel("True Emotion")

    # --- BOTTOM ROW: 决策图 (F1 over Threshold & PR Curve) ---
    # 📉 Subplot 5: F1-SCORE CURVE (VS CLASSIFICATION THRESHOLD)
    thresholds = np.linspace(0, 1, 100)
    for i in range(3):
        class_f1s = [f1_score(y_true_bin[:, i], y_probs[:, i] > t, zero_division=0) for t in thresholds]
        axs[2, 0].plot(thresholds, class_f1s, color=colors[i], lw=2.5, label=f'{labels[i]} Peak F1={np.max(class_f1s):.3f}')
    axs[2, 0].set_title("F1 Score Over Threshold (Class Robustness)", fontsize=14); axs[2, 0].set_xlabel("Classification Threshold"); axs[2, 0].set_ylabel("F1 Score")
    axs[2, 0].legend()

    # 📈 Subplot 6: PRECISION-RECALL CURVE (TRINITY CLASSES)
    for i in range(3):
        precision, recall, _ = precision_recall_curve(y_true_bin[:, i], y_probs[:, i])
        axs[2, 1].plot(recall, precision, color=colors[i], lw=3, label=f'{labels[i]} (AUC = {auc(recall, precision):.3f})')
    axs[2, 1].set_title("Precision-Recall Curve (Class Specific)", fontsize=14); axs[2, 1].set_xlabel("Recall (TPR)"); axs[2, 1].set_ylabel("Precision")
    axs[2, 1].legend(loc="lower left")

    # 🚀 Final Tweak
    plt.tight_layout(rect=[0, 0, 1, 0.96])
    summary_txt = f"Summary: Final Loss: {df_log['loss'].iloc[-1]:.4f} | Best F1: {df_log['val_f1'].max():.4f} | Epoch 15 F1: {df_log['val_f1'].iloc[-1]:.4f}"
    plt.figtext(0.5, 0.01, summary_txt, wrap=True, horizontalalignment='center', fontsize=12)
    plt.savefig(os.path.join(OUTPUT_DIR, "Trinity_Final_Dashboard.png"), dpi=300)
    print(f"🏆 全家桶综合结果仪表盘 {OUTPUT_DIR}/Trinity_Final_Dashboard.png 已生成！")

if __name__ == "__main__":
    plot_dashboard()