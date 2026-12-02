import { useEffect, useRef, useState } from "react";
import { Camera, Save, Trash2, UserRound } from "lucide-react";
import api from "../services/api";

const MAX_IMAGE_SIZE = 1024 * 1024;

function Avatar({ name, image, size = "h-24 w-24" }) {
  const [failed, setFailed] = useState(false);

  if (image && !failed) {
    return <img src={image} alt={`${name || "User"} profile`} onError={() => setFailed(true)} className={`${size} rounded-full border-4 border-white object-cover shadow-md`} />;
  }

  return <div className={`flex ${size} items-center justify-center rounded-full bg-slate-900 text-3xl font-bold text-white shadow-md`}>{name?.charAt(0)?.toUpperCase() || "U"}</div>;
}

function Profile() {
  const fileInputRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", profileImage: "", role: "", accountStatus: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const response = await api.get("/auth/me");
        if (!active) return;
        const user = response.data.user;
        setForm({ name: user.name || "", email: user.email || "", phone: user.phone || "", profileImage: user.profileImage || "", role: user.role || "Employee", accountStatus: user.accountStatus || "Active" });
      } catch (err) {
        if (active) setError(err.response?.data?.message || "Unable to load your profile.");
      } finally {
        if (active) setLoading(false);
      }
    };
    const timerId = window.setTimeout(() => void loadProfile(), 0);
    return () => { active = false; window.clearTimeout(timerId); };
  }, []);

  const choosePhoto = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setSuccess("");
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError("Please choose an image smaller than 1 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({ ...current, profileImage: String(reader.result || "") }));
    reader.onerror = () => setError("Unable to read the selected image.");
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setForm((current) => ({ ...current, profileImage: "" }));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    try {
      setSaving(true);
      const response = await api.patch("/auth/me", { name: form.name.trim(), phone: form.phone.trim(), profileImage: form.profileImage });
      const user = response.data.user;
      localStorage.setItem("user", JSON.stringify(user));
      window.dispatchEvent(new Event("user-profile-updated"));
      setForm((current) => ({ ...current, ...user }));
      setSuccess(response.data.message || "Profile updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-6 text-sm text-slate-500">Loading profile...</div>;

  return (
    <div className="mx-auto max-w-3xl">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600"><UserRound size={25} /></div><div><p className="text-xs font-bold tracking-[0.2em] text-blue-600">ACCOUNT SETTINGS</p><h1 className="mt-1 text-3xl font-bold text-slate-900">My profile</h1><p className="mt-2 text-sm text-slate-500">Manage your personal details and profile photo.</p></div></div>

        {error && <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
        {success && <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</div>}

        <form onSubmit={saveProfile} className="mt-8 space-y-7">
          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5"><div className="flex flex-col gap-5 sm:flex-row sm:items-center"><Avatar key={form.profileImage || "initial-avatar"} name={form.name} image={form.profileImage} /><div className="min-w-0 flex-1"><h2 className="font-bold text-slate-900">Profile photo</h2><p className="mt-1 text-sm text-slate-500">Use a JPG, PNG, or WebP image smaller than 1 MB.</p><input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={choosePhoto} className="hidden" /><div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100"><Camera size={17} />Choose photo</button>{form.profileImage && <button type="button" onClick={removePhoto} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50"><Trash2 size={17} />Remove</button>}</div></div></div></section>

          <div className="grid gap-5 sm:grid-cols-2"><label className="block text-sm font-medium text-slate-700">Full name<input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" /></label><label className="block text-sm font-medium text-slate-700">Email address<input value={form.email} disabled className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-500" /></label><label className="block text-sm font-medium text-slate-700">Phone number<input value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} placeholder="Add your phone number" autoComplete="tel" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100" /></label><label className="block text-sm font-medium text-slate-700">Current role<input value={form.role} disabled className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 capitalize text-slate-500" /></label><label className="block text-sm font-medium text-slate-700">Account status<input value={form.accountStatus} disabled className="mt-1.5 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-500" /></label></div>

          <div className="flex justify-end border-t border-slate-100 pt-5"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"><Save size={18} />{saving ? "Saving..." : "Save changes"}</button></div>
        </form>
      </section>
    </div>
  );
}

export default Profile;
