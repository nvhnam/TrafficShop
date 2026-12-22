import React from "react";
import Header from "./Header";
import MainHome from "./MainHome";
import About from "./About";
import Footer from "./Footer";
import { ScrollProvider } from "./ScrollContext";

const Home = () => {
  return (
    <ScrollProvider>
      <Header />
      <main id="main" className="ts-main">
        <MainHome />
        <About />
      </main>
      <Footer />
    </ScrollProvider>
  );
};

export default Home;
