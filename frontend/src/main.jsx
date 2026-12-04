import React, {useEffect} from "react";
import {createRoot} from "react-dom/client";
import markup from "./approvedMarkup.js";
import {initialize} from "./appointments.js";
import "./styles.css";
function App(){useEffect(()=>initialize(),[]);return <div dangerouslySetInnerHTML={{__html:markup}}/>;}
createRoot(document.getElementById("root")).render(<App/>);
