import json
import os

def merge():
    merged = []
    for i in range(4):
        chunk_path = f"src/data/questions_chunk_{i+1}.json"
        with open(chunk_path, "r", encoding="utf-8") as f:
            chunk = json.load(f)
            merged.extend(chunk)
            
    assert len(merged) == 253, f"Expected 253 questions, but got {len(merged)}"
    
    out_path = "src/data/questions.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(merged, f, indent=2, ensure_ascii=False)
        
    print("Successfully merged 4 chunks back into questions.json.")
    
    # Cleanup chunk files
    for i in range(4):
        try:
            os.remove(f"src/data/questions_chunk_{i+1}.json")
        except FileNotFoundError:
            pass
    print("Cleaned up chunk files.")

if __name__ == "__main__":
    merge()
