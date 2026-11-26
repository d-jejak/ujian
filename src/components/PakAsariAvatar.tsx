import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { PAK_ASARI_AVATAR_URL } from "../data/presets";

interface PakAsariAvatarProps {
  size?: "sm" | "md" | "lg" | "hero";
  className?: string;
}

export function PakAsariAvatar({ size = "md", className = "" }: PakAsariAvatarProps) {
  const [imgError, setImgError] = useState(false);

  const sizeClasses: Record<NonNullable<PakAsariAvatarProps["size"]>, string> = {
    sm: "w-9 h-9 rounded-full",
    md: "w-11 h-11 rounded-full",
    lg: "w-14 h-14 rounded-xl",
    hero: "w-full h-full rounded-xl",
  };

  if (imgError) {
    return (
      <div
        className={`${sizeClasses[size]} bg-gradient-to-br from-slate-800 to-blue-900 text-white flex items-center justify-center shrink-0 select-none ${className}`}
        aria-label="Foto Guru Pak Asari"
      >
        <GraduationCap className={size === "hero" ? "w-14 h-14 opacity-90" : "w-5 h-5"} />
      </div>
    );
  }

  return (
    <img
      src={PAK_ASARI_AVATAR_URL}
      alt="Pak Asari — Penguji Ujian Pendidikan Pancasila Berjenjang"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${sizeClasses[size]} object-cover object-[50%_15%] shrink-0 bg-slate-200 ${className}`}
    />
  );
}
