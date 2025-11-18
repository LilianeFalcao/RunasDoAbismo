import Game from "@/app/components/Game"
import { Toaster } from "sonner";

export default function Home() {
  return (
    <>
      <Game />
      <Toaster theme="dark" position="top-left"/>
    </>
  );
}
