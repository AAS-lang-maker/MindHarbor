import os, pickle, numpy as np

base = os.path.dirname(os.path.abspath(__file__))
for split in ['train', 'val']:
    folder = os.path.join(base, 'dataset', split)
    files = os.listdir(folder)
    filepath = os.path.join(folder, files[0])
    
    with open(filepath, 'rb') as f:
        data = pickle.load(f)
    
    print(f"\n=== {split}: {files[0]} ===")
    print(f"整体类型: {type(data)}")
    
    if isinstance(data, (list, tuple)):
        print(f"长度: {len(data)}")
        # 看前2个元素
        for i in range(min(2, len(data))):
            item = data[i]
            print(f"  元素[{i}] 类型: {type(item)}")
            if isinstance(item, dict):
                print(f"    键: {list(item.keys())}")
                for k, v in item.items():
                    if hasattr(v, 'shape'):
                        print(f"      {k}: shape={v.shape}, dtype={v.dtype}")
                    elif isinstance(v, (list, tuple)) and len(v) > 0:
                        print(f"      {k}: list长度={len(v)}, 第0个类型={type(v[0])}")
                    else:
                        print(f"      {k}: 类型={type(v)}, 值预览={str(v)[:60]}")
            elif hasattr(item, 'shape'):
                print(f"    shape={item.shape}, dtype={item.dtype}")
            elif isinstance(item, (list, tuple)):
                print(f"    list长度={len(item)}")
                for j in range(min(3, len(item))):
                    sub = item[j]
                    print(f"      [{j}] 类型={type(sub)}, shape={getattr(sub, 'shape', '无')}")
            else:
                print(f"    值: {str(item)[:100]}")
    
    elif isinstance(data, dict):
        print(f"键: {list(data.keys())}")
        for k, v in data.items():
            if hasattr(v, 'shape'):
                print(f"  {k}: shape={v.shape}, dtype={v.dtype}")
            elif isinstance(v, (list, tuple)):
                print(f"  {k}: list长度={len(v)}")
                for i in range(min(3, len(v))):
                    sub = v[i]
                    print(f"    [{i}] 类型={type(sub)}, shape={getattr(sub, 'shape', '无')}")
            else:
                print(f"  {k}: 类型={type(v)}, 值预览={str(v)[:60]}")
    
    elif hasattr(data, 'shape'):
        print(f"numpy array: shape={data.shape}, dtype={data.dtype}")
    
    else:
        print(f"未知类型，值预览: {str(data)[:200]}")