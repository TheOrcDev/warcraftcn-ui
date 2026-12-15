import type { AppProps } from "next/app";
import "./preview.css";

export default function PreviewApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
