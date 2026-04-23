import { useRef, useState } from "react";
import { uploadApi } from "@/api";
import { X } from "lucide-react";

type Props = {
  value: string[];
  onChange: (urls: string[]) => void;
  max?: number;
};

export default function ImageUploader({ value, onChange, max = 9 }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: FileList) => {
    const slots = Math.max(0, max - value.length);
    const chosen = Array.from(files).slice(0, slots);
    if (chosen.length === 0) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const f of chosen) {
        const { upload_url, public_url } = await uploadApi.presign(f.name, f.type || "image/jpeg");
        const r = await fetch(upload_url, {
          method: "PUT",
          body: f,
          headers: { "Content-Type": f.type || "image/jpeg" },
        });
        if (!r.ok) throw new Error(`上传失败: ${f.name}`);
        uploaded.push(public_url);
      }
      onChange([...value, ...uploaded]);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {value.map((url, i) => (
        <div key={url} className="relative aspect-square rounded-md overflow-hidden bg-neutral-100">
          <img src={url} alt="" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(value.filter((_, idx) => idx !== i))}
            className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-0.5"
            aria-label="删除"
          >
            <X size={14} />
          </button>
        </div>
      ))}
      {value.length < max && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="aspect-square rounded-md border-2 border-dashed text-neutral-400 text-sm flex items-center justify-center hover:border-brand hover:text-brand"
        >
          {uploading ? "上传中…" : "+ 添加图片"}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => e.target.files && handleFiles(e.target.files)}
      />
    </div>
  );
}
