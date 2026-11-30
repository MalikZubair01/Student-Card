"use client";
import { useEffect, useMemo, useRef, useState } from "react";

const empty = { name: "", className: "", section: "", roll: "", image: "" };

// Shrink photos before upload (fast on mobile data, small storage)
// code update
function compress(src, max = 640, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Could not read this image"));
    img.src = src;
  });
}

export default function Page() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [camOn, setCamOn] = useState(false);
  const [toast, setToast] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [viewer, setViewer] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);
  const formRef = useRef(null);
  const toastTimer = useRef(null);

  const say = (text, err = false) => {
    setToast({ text, err });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), err ? 6000 : 2800);
  };

  useEffect(() => {
    load();
    return () => stopCam();
  }, []);
  useEffect(() => {
    document.body.classList.toggle("lock", camOn || !!viewer);
    return () => document.body.classList.remove("lock");
  }, [camOn, viewer]);

  async function load() {
    try {
      const r = await fetch("/api/students", { cache: "no-store" });
      const d = await r.json().catch(() => ({ error: "Server error" }));
      if (!r.ok) throw new Error(d.error);
      setList(d);
    } catch (e) {
      say("Could not load records: " + e.message, true);
    }
    setLoaded(true);
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function startCam() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      streamRef.current = s;
      setCamOn(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = s;
      }, 60);
    } catch {
      say(
        "Camera not available. Allow camera access, or upload a photo.",
        true,
      );
    }
  }
  function stopCam() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  }
  async function snap() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    const data = await compress(c.toDataURL("image/jpeg"));
    setForm((f) => ({ ...f, image: data }));
    stopCam();
  }
  function onFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const data = await compress(r.result);
        setForm((x) => ({ ...x, image: data }));
      } catch (err) {
        say(err.message, true);
      }
    };
    r.readAsDataURL(f);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch(
        editId ? `/api/students/${editId}` : "/api/students",
        {
          method: editId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const d = await r.json().catch(() => ({ error: "Server error" }));
      if (!r.ok) throw new Error(d.error);
      say(editId ? "Record updated" : "Student saved");
      setForm(empty);
      setEditId(null);
      stopCam();
      await load();
    } catch (err) {
      say("Save failed: " + err.message, true);
    }
    setBusy(false);
  }
  function edit(s) {
    setForm({
      name: s.name || "",
      className: s.class_name || "",
      section: s.section || "",
      roll: s.roll || "",
      image: s.image_url || "",
    });
    setEditId(s.id);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function cancel() {
    setForm(empty);
    setEditId(null);
    stopCam();
  }
  async function remove(s) {
    if (!confirm(`Delete ${s.name || "this student"}?`)) return;
    try {
      const r = await fetch(`/api/students/${s.id}`, { method: "DELETE" });
      if (!r.ok)
        throw new Error(
          (await r.json().catch(() => ({}))).error || "Server error",
        );
      say("Record deleted");
      if (editId === s.id) cancel();
      await load();
    } catch (err) {
      say("Delete failed: " + err.message, true);
    }
  }
  const fileName = (s) =>
    `${(s.name || "student").replace(/\s+/g, "_")}_${s.roll || s.id}.jpg`;
  async function download(s) {
    try {
      const blob = await (await fetch(s.image_url)).blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName(s);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch {
      window.open(s.image_url, "_blank");
    }
  }

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return list;
    return list.filter((s) =>
      [s.name, s.class_name, s.section, s.roll].some((v) =>
        (v || "").toLowerCase().includes(t),
      ),
    );
  }, [list, q]);

  return (
    <>
      <header className="bar">
        <h1>Student Records</h1>
        <span className="count">{list.length} students</span>
      </header>

      <main className="wrap">
        <form className="card" onSubmit={submit} ref={formRef}>
          <h2>{editId ? "Edit student" : "Add student"}</h2>
          <div className="fields">
            <div className="full">
              <label htmlFor="n">Student name</label>
              <input
                id="n"
                type="text"
                autoComplete="off"
                value={form.name}
                onChange={set("name")}
              />
            </div>
            <div>
              <label htmlFor="c">Class</label>
              <input
                id="c"
                type="text"
                autoComplete="off"
                value={form.className}
                onChange={set("className")}
              />
            </div>
            <div>
              <label htmlFor="s">Section</label>
              <input
                id="s"
                type="text"
                autoComplete="off"
                value={form.section}
                onChange={set("section")}
              />
            </div>
            <div className="full">
              <label htmlFor="r">Roll number</label>
              <input
                id="r"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={form.roll}
                onChange={set("roll")}
              />
            </div>
          </div>

          <div className="photo">
            <div className="preview">
              {form.image ? (
                <img src={form.image} alt="Student" />
              ) : (
                "No photo yet"
              )}
            </div>
            <div className="photo-btns">
              <button type="button" className="ghost" onClick={startCam}>
                Take photo
              </button>
              <button type="button" onClick={() => fileRef.current.click()}>
                Upload photo
              </button>
              {form.image && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, image: "" }))}
                >
                  Remove photo
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={onFile}
              />
            </div>
          </div>

          <div className="submit">
            <button className="primary" type="submit" disabled={busy}>
              {busy ? "Saving…" : editId ? "Save changes" : "Save student"}
            </button>
            {editId && (
              <button type="button" onClick={cancel}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <section className="card">
          <div className="head">
            <h2>Students</h2>
            <input
              className="search"
              type="search"
              placeholder="Search name, class, roll"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search students"
            />
          </div>

          {!loaded && (
            <>
              <div className="skel" />
              <div className="skel" />
            </>
          )}
          {loaded && shown.length === 0 && (
            <p className="empty">
              {list.length === 0
                ? "No students yet. Add the first one above."
                : "No students match your search."}
            </p>
          )}
          {loaded && shown.length > 0 && (
            <div className="rows">
              <div className="row th">
                <span>Photo</span>
                <span>Name</span>
                <span>Class</span>
                <span>Section</span>
                <span>Roll no.</span>
                <span>Actions</span>
              </div>
              {shown.map((s) => (
                <div className="row" key={s.id}>
                  <button
                    className="thumb"
                    type="button"
                    disabled={!s.image_url}
                    onClick={() => setViewer(s.image_url)}
                    aria-label={`View photo of ${s.name || "student"}`}
                  >
                    {s.image_url ? (
                      <img src={s.image_url} alt="" loading="lazy" />
                    ) : (
                      (s.name || "?").charAt(0).toUpperCase()
                    )}
                  </button>
                  <div className="info">
                    <div className="name">{s.name || "—"}</div>
                    <div className="cell">
                      <span className="k">Class</span>
                      {s.class_name || "—"}
                    </div>
                    <div className="cell">
                      <span className="k">Section</span>
                      {s.section || "—"}
                    </div>
                    <div className="cell">
                      <span className="k">Roll no.</span>
                      {s.roll || "—"}
                    </div>
                  </div>
                  <div className="acts">
                    <button type="button" onClick={() => edit(s)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!s.image_url}
                      onClick={() => download(s)}
                    >
                      Photo
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => remove(s)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {camOn && (
        <div className="overlay" role="dialog" aria-label="Camera">
          <video ref={videoRef} autoPlay playsInline muted />
          <div className="cam-bar">
            <button type="button" className="plain" onClick={stopCam}>
              Cancel
            </button>
            <button
              type="button"
              className="shutter"
              onClick={snap}
              aria-label="Capture photo"
            />
            <span style={{ minWidth: 92 }} />
          </div>
        </div>
      )}

      {viewer && (
        <div className="viewer" onClick={() => setViewer("")}>
          <button type="button" onClick={() => setViewer("")}>
            Close
          </button>
          <img src={viewer} alt="Student" />
        </div>
      )}

      {toast && (
        <div className={`toast${toast.err ? " err" : ""}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  );
}
