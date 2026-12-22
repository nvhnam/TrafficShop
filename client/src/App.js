import React, { useState, useEffect } from "react";
import ToastHost from "./Components/Common/Toast";
import HeaderSub from "./Components/Home/HeaderSub";
import Footer from "./Components/Home/Footer";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useNavigationType,
} from "react-router-dom";
import Home from "./Components/Home/Home";
import Product from "./Components/Product/Product";
import About from "./Components/Home/About";
import AboutMore from "./Components/Home/AboutMore";
import DataV from "./Components/Visualization/AllCharts/AllCharts";
import ProductDetail from "./Components/Product/ProductDetail";
import Registration from "./Components/Authentication/Registration";
import LogIn from "./Components/Authentication/LogIn";
import ManagePage from "./Components/Admin/ManagePage";
import Cart from "./Components/Cart/Cart";

function App() {
  const [isChecked, setIsChecked] = useState(() => {
    let savedState = localStorage.getItem("toggleState");
    if (savedState === null) {
      localStorage.setItem("toggleState", "true");
      return (savedState = "true");
    }
    return savedState === "true" ? true : false;
  });

  useEffect(() => {
    localStorage.setItem("toggleState", isChecked);
  }, [isChecked]);

  const handleToggle = () => {
    setIsChecked(!isChecked);
  };

  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="/" exact element={<Home />} />
      <Route
        path="/about"
        exact
        element={
          <>
            <HeaderSub />
            <main id="main" className="ts-main">
              <About />
            </main>
            <Footer />
          </>
        }
      />
      <Route path="/about-us-more" exact element={<AboutMore />} />
      <Route path="/cart" element={<Cart isChecked={isChecked} />} />

      <Route path="/login" element={<LogIn />} />
      <Route path="/signup" element={<Registration />} />

      <Route
        path="/product-list"
        element={<Product isChecked={isChecked} isToggle={handleToggle} />}
      />
      <Route
        path="/product-detail/:productId"
        element={<ProductDetail isChecked={isChecked} />}
      />
      <Route path="/dv/:productId" element={<DataV />} />

      <Route path="/mng-page" element={<ManagePage />} />
    </Routes>
    <ToastHost />
    </>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
}

function AppLoading() {
  return (
    <Router>
      <App />
    </Router>
  );
}
export default AppLoading;
