import { Copy, Download, Linkedin, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { API } from "@/lib/api";

export function ShareBar({ handle, name }) {
  const card = `${API}/public/${handle}/card.png`;
  const url = `${API}/share/${handle}`;
  const text = `${name ? name + "'s" : "My"} code is verified on Wingtern: reviewed against a fixed contract and defended in a viva.`;
  const btn = "btn-ghost !px-3 !py-2 text-sm";
  return (
    <div data-testid="share-bar" className="space-y-3">
      <img data-testid="share-card-img" src={card} alt="Verified profile share card" className="w-full rounded-xl border-2 border-ink" />
      <div className="flex flex-wrap gap-2">
        <a data-testid="share-linkedin-btn" className={btn} target="_blank" rel="noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}><Linkedin className="h-4 w-4" />LinkedIn</a>
        <a data-testid="share-whatsapp-btn" className={btn} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
        <a data-testid="share-download-btn" className={btn} href={card} download={`wingtern-${handle}.png`} target="_blank" rel="noreferrer"><Download className="h-4 w-4" />Image</a>
        <button data-testid="share-copy-btn" type="button" className={btn} onClick={() => { navigator.clipboard.writeText(url); toast.success("Share link copied"); }}><Copy className="h-4 w-4" />Copy link</button>
      </div>
    </div>
  );
}
