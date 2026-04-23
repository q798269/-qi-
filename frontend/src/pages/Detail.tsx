import { useParams } from "react-router-dom";
import NominationView from "@/components/NominationView";

export default function Detail() {
  const { id } = useParams();
  const nid = Number(id);
  if (!Number.isFinite(nid)) {
    return <div className="max-w-3xl mx-auto p-6 text-neutral-400">无效的帖子</div>;
  }
  return <NominationView nid={nid} variant="page" />;
}
