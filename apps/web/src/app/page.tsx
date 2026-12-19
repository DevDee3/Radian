import { Capabilities, DocsCta, Developers, Ecosystem, Footer, Hero, How, Nav, Problem, Security } from "@/components/landing/sections";

export default function Home() {
  return (
    <>
      <Nav />
      <main><Hero /><Problem /><How /><Capabilities /><Developers /><Ecosystem /><Security /><DocsCta /></main>
      <Footer />
    </>
  );
}
