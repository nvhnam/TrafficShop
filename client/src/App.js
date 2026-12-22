import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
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
      <Route path="/about" exact element={<About />} />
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
    </>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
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
