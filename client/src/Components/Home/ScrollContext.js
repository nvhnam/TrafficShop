import React, { createContext, useContext, useRef } from "react";
import PropTypes from "prop-types";

const ScrollContext = createContext({
  aboutRef: { current: null },
  scrollToAbout: () => {},
});

export const ScrollProvider = ({ children }) => {
  const aboutRef = useRef();

  const scrollToAbout = () => {
    if (aboutRef.current) {
      aboutRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <ScrollContext.Provider value={{ scrollToAbout, aboutRef }}>
      {children}
    </ScrollContext.Provider>
  );
};

// Add prop type validation for children
ScrollProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useScroll = () => {
  return useContext(ScrollContext);
};
