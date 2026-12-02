import { useState } from "react";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const passwordRequirements = [
  { label: "At least 8 characters", test: (value) => value.length >= 8 },
  { label: "One uppercase letter", test: (value) => /[A-Z]/.test(value) },
  { label: "One lowercase letter", test: (value) => /[a-z]/.test(value) },
  { label: "One number", test: (value) => /\d/.test(value) },
  { label: "One special character", test: (value) => /[^\w\s]/.test(value) },
];

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    requestedRole: "Employee",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const register = async (event) => {
    event.preventDefault();
    setError("");

    if (!passwordRequirements.every((requirement) => requirement.test(form.password))) {
      setError("Please choose a password that meets all requirements.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);
      const response = await api.post("/auth/register", {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        requestedRole: form.requestedRole,
      });

      navigate("/", {
        replace: true,
        state: { message: response.data.message },
      });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create your account.");
    } finally {
      setLoading(false);
    }
  };

  const requiresApproval = form.requestedRole === "HR" || form.requestedRole === "Manager";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
        <p className="text-sm font-semibold tracking-wide text-blue-600">COMPANY PORTAL</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-2 text-sm text-slate-500">Choose the access type you need. HR and Manager requests require Admin approval.</p>

        {error && <div className="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}

        <form onSubmit={register} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Full name</label>
            <input
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              placeholder="Enter your full name"
              autoComplete="name"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Email address</label>
            <input
              type="email"
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Requested access</label>
            <select
              value={form.requestedRole}
              onChange={(event) => updateField("requestedRole", event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            >
              <option value="Employee">Employee</option>
              <option value="Manager">Manager — approval required</option>
              <option value="HR">HR — approval required</option>
            </select>
            {requiresApproval && <p className="mt-1.5 text-xs text-amber-700">An Admin must approve this request before you can log in.</p>}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(event) => updateField("password", event.target.value)}
                placeholder="Create a strong password"
                autoComplete="new-password"
                required
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-11 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
              <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800" aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2">
              {passwordRequirements.map((requirement) => {
                const met = requirement.test(form.password);
                return <p key={requirement.label} className={met ? "flex items-center gap-1 text-emerald-700" : "flex items-center gap-1 text-slate-500"}><CheckCircle2 size={13} />{requirement.label}</p>;
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Confirm password</label>
            <div className="relative">
              <input
                type={showConfirmation ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(event) => updateField("confirmPassword", event.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
                className="w-full rounded-lg border border-slate-300 py-2.5 pl-3 pr-11 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
              <button type="button" onClick={() => setShowConfirmation((current) => !current)} className="absolute inset-y-0 right-0 px-3 text-slate-500 hover:text-slate-800" aria-label={showConfirmation ? "Hide password" : "Show password"}>
                {showConfirmation ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400">
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">Already have an account? <Link to="/" className="font-semibold text-blue-600 hover:underline">Log in</Link></p>
      </div>
    </div>
  );
}

export default Register;
