import { Copy, Download, Linkedin, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { API } from "@/lib/api";
import { SectionLabel } from "@/components/wt/ui";

export function ShareLesson({ lessonKey, title, interest }) {
  const card = `${API}/learn/public/${lessonKey}/card.png`;
  const url = `${API}/learn/public/${lessonKey}/share`;
  const text = `I just learned "${title}" through ${interest} on Wingtern.`;
  const btn = "btn-ghost !px-3 !py-2 text-sm";
  return (
    <section data-testid="share-lesson" className="card-ink rise bg-white p-5">
      <SectionLabel>Share what you learned</SectionLabel>
      <img data-testid="lesson-card-img" src={card} alt="Lesson share card" className="mt-3 w-full rounded-xl border-2 border-ink" />
      <div className="mt-3 flex flex-wrap gap-2">
        <a data-testid="lesson-share-linkedin" className={btn} target="_blank" rel="noreferrer" href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}><Linkedin className="h-4 w-4" />LinkedIn</a>
        <a data-testid="lesson-share-whatsapp" className={btn} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}><MessageCircle className="h-4 w-4" />WhatsApp</a>
        <a data-testid="lesson-share-download" className={btn} href={card} download={`wingtern-lesson-${lessonKey}.png`} target="_blank" rel="noreferrer"><Download className="h-4 w-4" />Image</a>
        <button data-testid="lesson-share-copy" type="button" className={btn} onClick={() => { navigator.clipboard.writeText(url); toast.success("Share link copied"); }}><Copy className="h-4 w-4" />Copy link</button>
      </div>
    </section>
  );
}
