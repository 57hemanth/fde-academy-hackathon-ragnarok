import Landing from "@/components/landing/Landing";

// Old console links (/?as=…&q=…) now belong to the desk at /app/.
const legacyRedirect = `try{var s=location.search;if(/[?&](as|q)=/.test(s))location.replace("/app/"+s+location.hash)}catch(e){}`;

export default function Home() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: legacyRedirect }} />
      <Landing />
    </>
  );
}
