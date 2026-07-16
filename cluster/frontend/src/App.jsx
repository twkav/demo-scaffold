import { useEffect, useState } from "react";

export default function App() {
  const [info, setInfo] = useState({ title: "loading…", namespace: "" });

  useEffect(() => {
    fetch("/api/")
      .then((res) => res.json())
      .then((data) => setInfo({ title: data.title, namespace: data.namespace }))
      .catch(() => setInfo({ title: "backend unavailable", namespace: "" }));
  }, []);

  return (
    <main
      style={{
        fontFamily: "system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        gap: "0.5rem",
      }}
    >
      <h1>{info.title}</h1>
      {info.namespace && <p>Namespace: {info.namespace}</p>}
    </main>
  );
}
