import type { Me, Wedding } from "@/lib/db";
export type Props = { me: Me; wedding: Wedding; partner?: Me; reload: () => void };
