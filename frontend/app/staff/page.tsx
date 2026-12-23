"use client";
import dynamic from "next/dynamic";
import "../style.css";

// Only in the browser: the server cannot see the saved sign-in, so it would draw the wrong screen.
export default dynamic(() => import("./Staff"), { ssr: false });
