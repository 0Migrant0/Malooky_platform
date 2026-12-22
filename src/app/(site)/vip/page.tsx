import { redirect } from "next/navigation";
import { requestLang } from "@/lib/request-locale";
import { localizedPath } from "@/lib/locale-path";

export default async function VipPage(): Promise<never> {
  redirect(localizedPath(await requestLang(), "/consult"));
}
