import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { FormFields } from "../Form";
import { Avatar, Button, PageTitle, useToast } from "../ui";

const PROFILE_FIELDS = [
  { name: "first_name", label: "First name" },
  { name: "last_name", label: "Last name" },
  { name: "title", label: "Job title" },
  { name: "phone", label: "Phone" },
  { name: "avatar_color", label: "Avatar colour", type: "color" },
];

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState(user);
  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm: "" });
  const [pwErrors, setPwErrors] = useState({});

  const save = useMutation({
    mutationFn: (body) => api("/auth/me/", { method: "PATCH", body }),
    onSuccess: (u) => { setUser(u); toast("Profile saved"); },
    onError: (e) => toast(e.message, "error"),
  });
  const change = useMutation({
    mutationFn: () => api("/auth/change-password/", { method: "POST", body: { current_password: pw.current_password, new_password: pw.new_password } }),
    onSuccess: () => { setPw({ current_password: "", new_password: "", confirm: "" }); setPwErrors({}); toast("Password changed"); },
    onError: (e) => { setPwErrors(e.data || {}); toast(e.message, "error"); },
  });

  return (
    <div className="max-w-3xl">
      <PageTitle title="Your profile" subtitle={`${user.email} · ${user.role}`} />
      <form className="card rise-in p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); save.mutate(Object.fromEntries(PROFILE_FIELDS.map((f) => [f.name, values[f.name]]))); }}>
        <div className="mb-6 flex items-center gap-4">
          <span className="relative"><span aria-hidden className="adm-glow absolute -inset-2 rounded-full opacity-30 blur-md" style={{ background: values.avatar_color || "#1E82E8" }} /><Avatar className="relative transition-colors duration-500" user={{ ...user, ...values, name: `${values.first_name || ""} ${values.last_name || ""}`.trim() || user.name }} size={64} /></span>
          <div><div className="font-semibold text-white">{user.name}</div><div className="text-sm text-slate-400">{values.title || "No title yet"}</div></div>
        </div>
        <FormFields fields={PROFILE_FIELDS} values={values} setValues={setValues} />
        <div className="mt-6 flex justify-end"><Button type="submit" loading={save.isPending}>Save profile</Button></div>
      </form>

      <form className="card rise-in mt-6 p-5 [animation-delay:0.12s] sm:p-6" onSubmit={(e) => {
        e.preventDefault();
        if (pw.new_password !== pw.confirm) { setPwErrors({ confirm: "Passwords don't match" }); return; }
        change.mutate();
      }}>
        <h2 className="mb-5 font-semibold">Change password</h2>
        <FormFields values={pw} setValues={setPw} errors={pwErrors} fields={[
          { name: "current_password", label: "Current password", type: "password", span: 2, required: true },
          { name: "new_password", label: "New password", type: "password", required: true, help: "At least 8 characters, not too common" },
          { name: "confirm", label: "Confirm new password", type: "password", required: true },
        ]} />
        <div className="mt-6 flex justify-end"><Button type="submit" loading={change.isPending}>Update password</Button></div>
      </form>
    </div>
  );
}
