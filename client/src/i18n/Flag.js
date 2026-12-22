// Flags as inline SVG, because Windows shows emoji flags as two letters.
// "en": the United Kingdom (the label rules are the UK's), "vi": Viet Nam.
import { useId } from "react";
import "./Flag.css";

export default function Flag({ code, width = 20, className = "" }) {
  const id = useId().replace(/:/g, "");
  const height = Math.round((width * 2) / 3);
  const common = {
    width,
    height,
    className: `ts-flag ${className}`.trim(),
    role: "img",
    "aria-hidden": "true",
    focusable: "false",
  };
  if (code === "vi") {
    return (
      <svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid slice" {...common}>
        <rect width="30" height="20" fill="#DA251D" />
        <polygon
          fill="#FFFF00"
          points="15,4 16.347,8.146 20.706,8.146 17.18,10.708 18.527,14.854 15,12.292 11.473,14.854 12.82,10.708 9.294,8.146 13.653,8.146"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" {...common}>
      <clipPath id={`${id}-s`}>
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath id={`${id}-t`}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath={`url(#${id}-s)`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${id}-t)`} stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}
