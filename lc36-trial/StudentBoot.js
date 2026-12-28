"use strict";
document.getElementById("trial-offline").addEventListener("change",e=>LC36Bridge.setOffline(e.target.checked));
document.getElementById("trial-lose").addEventListener("change",e=>LC36Bridge.setLose(e.target.checked));
