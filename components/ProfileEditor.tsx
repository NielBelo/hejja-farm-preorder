"use client";

import { createClient } from "@/lib/supabase/client";
import Image from "next/image";
import { memo, useEffect, useRef, useState } from "react";
import {
    CheckIcon,
    EnvelopeIcon,
    LockClosedIcon,
    MapIcon,
    MapPinIcon,
    PencilSquareIcon,
    PhoneIcon,
    XMarkIcon,
    ChevronDownIcon,
} from "@heroicons/react/24/outline";
import { formatHungarianPhoneInput, normalizeHungarianPhone } from "@/lib/phoneNumber";

type Profile = {
    first_name: string;
    last_name: string;
    phone: string;
    county: string | null;
    city: string;
};

type ProfileForm = Profile & {
    email: string;
};

type SaveResult = {
    profileSaved: boolean;
    emailChangeRequested: boolean;
    passwordChanged: boolean;
};

const counties = [
    "Bács-Kiskun",
    "Baranya",
    "Békés",
    "Borsod-Abaúj-Zemplén",
    "Budapest",
    "Csongrád-Csanád",
    "Fejér",
    "Győr-Moson-Sopron",
    "Hajdú-Bihar",
    "Heves",
    "Jász-Nagykun-Szolnok",
    "Komárom-Esztergom",
    "Nógrád",
    "Pest",
    "Somogy",
    "Szabolcs-Szatmár-Bereg",
    "Tolna",
    "Vas",
    "Veszprém",
    "Zala",
];

function formatStoredPhone(value: string): string {
    if (!value) {
        return "+36";
    }

    return formatHungarianPhoneInput(value);
}

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function ProfileEditor({
    userId,
    email,
    profile,
}: {
    userId: string;
    email: string;
    profile: Profile;
}) {
    const supabase = createClient();

    const initialProfile: ProfileForm = {
        ...profile,
        email,
        phone: formatStoredPhone(profile.phone),
    };

    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [form, setForm] = useState<ProfileForm>(initialProfile);
    const [savedProfile, setSavedProfile] =
        useState<ProfileForm>(initialProfile);

    const [isPasswordEditing, setIsPasswordEditing] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [saveError, setSaveError] = useState("");
    const [saveSuccess, setSaveSuccess] = useState("");

    const normalizedPhone = normalizeHungarianPhone(form.phone);

    const requiredProfileFieldsValid =
        form.last_name.trim() !== "" &&
        form.first_name.trim() !== "" &&
        isValidEmail(form.email) &&
        normalizedPhone !== null &&
        form.county !== null &&
        form.county.trim() !== "" &&
        form.city.trim() !== "";

    const passwordValid =
        !isPasswordEditing ||
        (
            newPassword.length >= 6 &&
            newPassword === confirmPassword
        );

    const canSave =
        requiredProfileFieldsValid &&
        passwordValid &&
        !isSaving;

    const handleChange = (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;

        if (name === "phone") {
            setForm((prev) => ({
                ...prev,
                phone: formatHungarianPhoneInput(value),
            }));

            return;
        }

        setForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleStartEditing = () => {
        setSaveError("");
        setSaveSuccess("");

        setForm({
            ...savedProfile,
            phone: formatStoredPhone(savedProfile.phone),
        });

        setNewPassword("");
        setConfirmPassword("");
        setIsPasswordEditing(false);
        setIsEditing(true);
    };

    const handleCancel = () => {
        setForm(savedProfile);

        setNewPassword("");
        setConfirmPassword("");
        setIsPasswordEditing(false);

        setSaveError("");
        setSaveSuccess("");

        setIsEditing(false);
    };

    const handleStartPasswordEditing = () => {
        setNewPassword("");
        setConfirmPassword("");
        setIsPasswordEditing(true);
    };

    const handleSave = async () => {
        setSaveError("");
        setSaveSuccess("");

        const phone = normalizeHungarianPhone(form.phone);

        if (
            !form.last_name.trim() ||
            !form.first_name.trim() ||
            !form.email.trim() ||
            !form.county?.trim() ||
            !form.city.trim()
        ) {
            setSaveError(
                "Kérjük, töltse ki az összes kötelező mezőt."
            );
            return;
        }

        if (!isValidEmail(form.email)) {
            setSaveError(
                "Kérjük, adjon meg érvényes e-mail címet."
            );
            return;
        }

        if (!phone) {
            setSaveError(
                "Kérjük, adjon meg érvényes magyar telefonszámot."
            );
            return;
        }

        if (isPasswordEditing) {
            if (newPassword.length < 6) {
                setSaveError(
                    "Az új jelszónak legalább 6 karakter hosszúnak kell lennie."
                );
                return;
            }

            if (newPassword !== confirmPassword) {
                setSaveError(
                    "A két megadott jelszó nem egyezik."
                );
                return;
            }
        }

        setIsSaving(true);

        const result: SaveResult = {
            profileSaved: false,
            emailChangeRequested: false,
            passwordChanged: false,
        };

        const errors: string[] = [];

        /*
         * 1. SZEMÉLYES PROFILADATOK
         */
        const { error: profileError } = await supabase
            .from("profiles")
            .update({
                first_name: form.first_name.trim(),
                last_name: form.last_name.trim(),
                phone,
                county: form.county,
                city: form.city.trim(),
            })
            .eq("id", userId);

        if (profileError) {
            console.error(
                "Profil mentési hiba:",
                profileError
            );

            errors.push(
                "A személyes adatok mentése sikertelen."
            );
        } else {
            result.profileSaved = true;
        }

        /*
         * 2. E-MAIL CÍM
         *
         * Csak akkor indítunk Auth-módosítást,
         * ha ténylegesen változott.
         */
        const emailChanged =
            form.email.trim().toLowerCase() !==
            savedProfile.email.trim().toLowerCase();

        if (emailChanged) {
            const { error: emailError } =
                await supabase.auth.updateUser({
                    email: form.email.trim(),
                });

            if (emailError) {
                console.error(
                    "E-mail módosítási hiba:",
                    emailError
                );

                errors.push(
                    "Az e-mail cím módosításának elindítása sikertelen."
                );
            } else {
                result.emailChangeRequested = true;
            }
        }

        /*
         * 3. JELSZÓ
         *
         * Csak akkor módosítjuk, ha a felhasználó
         * megnyitotta a jelszó módosítását.
         */
        if (isPasswordEditing) {
            const { error: passwordError } =
                await supabase.auth.updateUser({
                    password: newPassword,
                });

            if (passwordError) {
                console.error(
                    "Jelszó módosítási hiba:",
                    passwordError
                );

                errors.push(
                    "A jelszó módosítása sikertelen."
                );
            } else {
                result.passwordChanged = true;
            }
        }

        setIsSaving(false);

        /*
         * Ha a profiladatok mentése sikerült,
         * azokat már tekinthetjük az új mentett állapotnak.
         *
         * Az e-mail viszont addig NEM lesz a megjelenített
         * aktuális e-mail, amíg a Supabase megerősítési
         * folyamata ténylegesen le nem zárul.
         */
        if (result.profileSaved) {
            setSavedProfile((prev) => ({
                ...prev,
                first_name: form.first_name.trim(),
                last_name: form.last_name.trim(),
                phone: formatHungarianPhoneInput(phone),
                county: form.county,
                city: form.city.trim(),
            }));
        }

        /*
         * Jelszó mezők biztonságos ürítése.
         */
        if (result.passwordChanged) {
            setNewPassword("");
            setConfirmPassword("");
            setIsPasswordEditing(false);
        }

        /*
         * Ha bármi hibára futott, szerkesztési módban
         * maradunk, hogy a felhasználó lássa és javíthassa.
         */
        if (errors.length > 0) {
            setSaveError(errors.join(" "));
            return;
        }

        /*
         * Teljes siker.
         */
        if (result.emailChangeRequested) {
            setSaveSuccess(
                `A személyes adatok mentése sikerült. ` +
                `Az új e-mail cím (${form.email.trim()}) ` +
                `megerősítéséhez levelet küldtünk.`
            );
        } else if (result.passwordChanged) {
            setSaveSuccess(
                "A személyes adatok és a jelszó módosítása sikerült."
            );
        } else {
            setSaveSuccess(
                "A személyes adatok módosítása sikerült."
            );
        }

        /*
         * Az Authban még a régi e-mail az aktuális,
         * ezért a read-only kártyán azt hagyjuk.
         */
        setForm((prev) => ({
            ...prev,
            email: savedProfile.email,
        }));

        setIsEditing(false);
    };

    return (
        <>
            {/* VÁSÁRLÓI ADATLAP */}
            <div
                className="
                    relative overflow-hidden
                    rounded-2xl border border-[#C4B49D]
                    bg-[#FAF8F3] shadow-lg
                "
            >
                <SecurityPattern />
                <GuillocheRosette />
                <div
                    className="pointer-events-none absolute inset-1.5 z-30 rounded-[0.85rem] border border-[rgb(67,133,45)]/30"
                    aria-hidden="true"
                />

                {/* TELJES KÁRTYATARTALOM */}
                <div className="relative z-10 p-7 sm:p-10">

                    {/* FEJLÉC */}
                    <div
                        className="
                            relative z-20
                            -mx-7 -mt-7 mb-7
                            flex flex-col gap-4
                            bg-[#E0EED4]
                            border-b border-[rgb(67,133,45)]/25
                            px-7 py-6
                            sm:-mx-10 sm:-mt-10 sm:px-10
                            sm:flex-row
                            sm:items-center
                            sm:justify-between
                        "
                    >
                        <div className="flex items-center gap-4">

                            {/* PROFIL IKON */}
                            <div
                                className="
                                    flex h-16 w-16 shrink-0
                                    items-center justify-center
                                    rounded-xl
                                    border-2
                                    border-2 border-[rgb(67,133,45)]
                                    bg-white
                                "
                            >
                                <svg
                                    viewBox="0 0 64 64"
                                    className="h-11 w-11 text-[rgb(67,133,45)]"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <circle
                                        cx="32"
                                        cy="21"
                                        r="10"
                                    />

                                    <path
                                        d="
                                            M12 54
                                            C14 42 21 36 32 36
                                            C43 36 50 42 52 54
                                        "
                                    />
                                </svg>
                            </div>

                            <div>
                                <div
                                    className="
                                        text-2xl font-bold
                                        tracking-wide text-[#3F6B31]
                                    "
                                >
                                    {savedProfile.last_name.toUpperCase()}{" "}
                                    {savedProfile.first_name.toUpperCase()}
                                </div>

                                <div
                                    className="
                                        mt-1 text-base font-medium
                                        uppercase tracking-[0.18em]
                                        text-[rgb(138,115,85)]
                                    "
                                >
                                    Héjja Ökofarm vásárlói adatlap
                                </div>
                            </div>
                        </div>

                        {!isEditing && (
                            <button
                                type="button"
                                onClick={handleStartEditing}
                                className="
                                    flex items-center
                                    justify-center gap-2
                                    rounded-lg
                                    bg-[rgb(67,133,45)] px-5 py-3
                                    text-base font-semibold
                                    text-white shadow-sm
                                    transition
                                    hover:opacity-90
                                "
                            >
                                <PencilSquareIcon className="h-5 w-5" />
                                Szerkesztés
                            </button>
                        )}
                    </div>

                    {/* VISSZAJELZÉS */}
                    {!isEditing && saveSuccess && (
                        <div
                            className="
                                mb-6 rounded-lg
                                border border-[#43852D]/30
                                bg-[#F0F5EB] px-4 py-3
                                text-base text-[#43852D]
                            "
                        >
                            {saveSuccess}
                        </div>
                    )}

                    {/* PROFILADATOK */}
                    {!isEditing ? (
                        <ReadOnlyProfile
                            profile={savedProfile}
                            userId={userId}
                        />
                    ) : (
                        <EditProfile
                            form={form}
                            handleChange={handleChange}
                            isPasswordEditing={isPasswordEditing}
                            newPassword={newPassword}
                            confirmPassword={confirmPassword}
                            onStartPasswordEditing={
                                handleStartPasswordEditing
                            }
                            onNewPasswordChange={
                                setNewPassword
                            }
                            onConfirmPasswordChange={
                                setConfirmPassword
                            }
                        />
                    )}

                    {/* HIBA */}
                    {isEditing && saveError && (
                        <div
                            className="
                                mt-6 rounded-lg
                                border border-red-200
                                bg-red-50 px-4 py-3
                                text-base text-red-600
                            "
                        >
                            {saveError}
                        </div>
                    )}

                    {/* SZERKESZTÉS GOMBJAI */}
                    {isEditing && (
                        <div
                            className="
                                mt-7 flex flex-wrap justify-end gap-3
                                pt-5
                            "
                        >
                            <button
                                type="button"
                                onClick={handleCancel}
                                disabled={isSaving}
                                className="
                                    flex items-center gap-2
                                    rounded-lg
                                    border border-[#C4B49D]
                                    bg-white px-5 py-3
                                    text-base font-semibold
                                    text-[rgb(108,90,66)]
                                    transition hover:bg-[#F0F5EB]
                                    disabled:opacity-50
                                "
                            >
                                <XMarkIcon className="h-5 w-5" />
                                Mégse
                            </button>

                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={!canSave}
                                className="
    flex items-center gap-2
    rounded-lg
    bg-[rgb(67,133,45)]
    px-5 py-3
    text-base font-semibold
    text-white
    transition
    hover:opacity-90
    disabled:cursor-not-allowed
    disabled:bg-[#F0F5EB]
    disabled:text-[rgb(67,133,45)]/50
    disabled:opacity-100
"
                            >
                                <CheckIcon className="h-5 w-5" />

                                {isSaving
                                    ? "Mentés..."
                                    : "Mentés"}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

function ReadOnlyProfile({
    profile,
    userId,
}: {
    profile: ProfileForm;
    userId: string;
}) {
    return (
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2">

            {/* 1. SOR */}
            <InfoField
                icon={<EnvelopeIcon className="h-6 w-6" />}
                label="E-mail cím"
                value={profile.email}
            />

            <InfoField
                icon={<MapIcon className="h-6 w-6" />}
                label="Megye"
                value={profile.county ?? "-"}
            />

            {/* 2. SOR */}
            <InfoField
                icon={<PhoneIcon className="h-6 w-6" />}
                label="Telefonszám"
                value={formatStoredPhone(profile.phone)}
            />

            <InfoField
                icon={<MapPinIcon className="h-6 w-6" />}
                label="Település"
                value={profile.city.trim() || "-"}
            />

            {/* 3. SOR */}
            <SecurityBarcode userId={userId} />

            <FarmVerificationMark />
        </div>
    );
}

function InfoField({
    icon,
    label,
    value,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="border-b border-[#D4CCBE] pb-4">
            <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex rounded-md bg-[#E0EED4] p-1.5 text-[rgb(67,133,45)] [&>svg]:h-5 [&>svg]:w-5">
                    {icon}
                </span>

                <span
                    className="
                        text-base font-medium uppercase
                        tracking-wider text-[rgb(108,90,66)]
                    "
                >
                    {label}
                </span>
            </div>

            <div className="pl-10 text-lg font-semibold text-gray-900">
                {value}
            </div>
        </div>
    );
}

function EditProfile({
    form,
    handleChange,
    isPasswordEditing,
    newPassword,
    confirmPassword,
    onStartPasswordEditing,
    onNewPasswordChange,
    onConfirmPasswordChange,
}: {
    form: ProfileForm;
    handleChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => void;
    isPasswordEditing: boolean;
    newPassword: string;
    confirmPassword: string;
    onStartPasswordEditing: () => void;
    onNewPasswordChange: (value: string) => void;
    onConfirmPasswordChange: (value: string) => void;
}) {
    return (
        <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">

            {/* 1. SOR */}
            <ProfileInput
                label="Vezetéknév"
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                required
            />

            <ProfileInput
                label="Keresztnév"
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                required
            />

            {/* 2. SOR */}
            <div>
                <ProfileInput
                    label="E-mail cím"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    type="email"
                    inputMode="email"
                    required
                />

                <div className="mt-2 text-base leading-6 text-gray-500">
                    Módosítás esetén megerősítő e-mailt küldünk
                    az új címre.
                </div>
            </div>

            <CountySelect
                value={form.county ?? ""}
                onChange={(county) =>
                    handleChange({
                        target: {
                            name: "county",
                            value: county,
                        },
                    } as React.ChangeEvent<HTMLSelectElement>)
                }
            />

            {/* 3. SOR */}
            <ProfileInput
                label="Telefonszám"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                type="tel"
                inputMode="tel"
                placeholder="+36 30 123 4567"
                required
            />

            <ProfileInput
                label="Település"
                name="city"
                value={form.city}
                onChange={handleChange}
                required
            />

            {/* JELSZÓ */}
            <div className="sm:col-span-2">
                {!isPasswordEditing ? (
                    <button
                        type="button"
                        onClick={onStartPasswordEditing}
                        className="
                            flex items-center gap-2
                            rounded-lg
                            border border-gray-200
                            bg-white px-5 py-3
                            text-base font-semibold
                            text-gray-600
                            transition
                            hover:border-[rgb(67,133,45)]/30
                            hover:bg-[#F0F5EB]
                            hover:text-[rgb(67,133,45)]
                        "
                    >
                        <LockClosedIcon className="h-5 w-5" />
                        Jelszó módosítása
                    </button>
                ) : (
                    <div
                        className="
                            rounded-xl
                            border border-gray-200
                            bg-white/80 p-4
                        "
                    >
                        <div className="mb-4 flex items-center gap-2">
                            <LockClosedIcon
                                className="
                                    h-5 w-5
                                    text-[rgb(67,133,45)]
                                "
                            />

                            <div>
                                <div
                                    className="
                                        text-lg font-semibold
                                        text-gray-700
                                    "
                                >
                                    Jelszó módosítása
                                </div>

                                <div className="text-base text-gray-500">
                                    Az új jelszó legalább 6 karakter legyen.
                                </div>
                            </div>
                        </div>

                        <div
                            className="
                                grid gap-4
                                sm:grid-cols-2
                            "
                        >
                            <PasswordInput
                                label="Új jelszó"
                                value={newPassword}
                                onChange={onNewPasswordChange}
                            />

                            <PasswordInput
                                label="Új jelszó ismét"
                                value={confirmPassword}
                                onChange={onConfirmPasswordChange}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function CountySelect({
    value,
    onChange,
}: {
    value: string;
    onChange: (value: string) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleOutsideClick = (event: MouseEvent) => {
            if (
                containerRef.current &&
                !containerRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);

    const handleSelect = (county: string) => {
        onChange(county);
        setIsOpen(false);
    };

    return (
        <div ref={containerRef} className="relative">
            <FieldLabel required>
                Megye
            </FieldLabel>

            {/* KIVÁLASZTÓ MEZŐ */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className={`
                    flex w-full items-center justify-between
                    rounded-lg border
                    bg-white px-4 py-3
                    text-left text-lg text-gray-800
                    outline-none transition
                    ${
                        isOpen
                            ? "border-[rgb(67,133,45)] ring-2 ring-[rgb(67,133,45)]/10"
                            : "border-gray-300"
                    }
                `}
            >
                <span
                    className={
                        value
                            ? "text-gray-800"
                            : "text-gray-400"
                    }
                >
                    {value || "Válasszon megyét"}
                </span>

                <ChevronDownIcon
                    className={`
                        h-5 w-5 shrink-0
                        text-gray-400
                        transition-transform duration-200
                        ${isOpen ? "rotate-180" : ""}
                    `}
                />
            </button>

            {/* LENYÍLÓ LISTA */}
            {isOpen && (
                <div
                    className="
                        absolute left-0 right-0 z-40
                        mt-1.5
                        overflow-hidden
                        rounded-xl
                        border border-gray-200
                        bg-white
                        shadow-lg
                    "
                >
                    <div
                        role="listbox"
                        className="
                            max-h-64
                            overflow-y-auto
                            p-1.5
                        "
                    >
                        {counties.map((county) => {
                            const isSelected = county === value;

                            return (
                                <button
                                    key={county}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    onClick={() =>
                                        handleSelect(county)
                                    }
                                    className={`
                                        flex w-full
                                        items-center justify-between
                                        rounded-lg
                                        px-4 py-3
                                        text-left text-base
                                        text-gray-800
                                        transition-colors
                                        hover:bg-[#F0F5EB]
                                        ${
                                            isSelected
                                                ? "bg-[#F0F5EB] font-medium"
                                                : "bg-white"
                                        }
                                    `}
                                >
                                    <span>
                                        {county}
                                    </span>

                                    {isSelected && (
                                        <CheckIcon
                                            className="
                                                h-5 w-5 shrink-0
                                                text-[rgb(67,133,45)]
                                            "
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

function ProfileInput({
    label,
    name,
    value,
    onChange,
    type = "text",
    inputMode,
    placeholder,
    required = false,
}: {
    label: string;
    name: string;
    value: string;
    onChange: (
        e: React.ChangeEvent<HTMLInputElement>
    ) => void;
    type?: React.HTMLInputTypeAttribute;
    inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
    placeholder?: string;
    required?: boolean;
}) {
    return (
        <div>
            <FieldLabel required={required}>
                {label}
            </FieldLabel>

            <input
                type={type}
                inputMode={inputMode}
                name={name}
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                required={required}
                className="
                    w-full rounded-lg
                    border border-gray-300
                    bg-white px-4 py-3
                    text-lg text-gray-800 outline-none
                    transition
                    placeholder:text-gray-300
                    focus:border-[rgb(67,133,45)]
                    focus:ring-2
                    focus:ring-[rgb(67,133,45)]/10
                "
            />
        </div>
    );
}

function PasswordInput({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return (
        <div>
            <FieldLabel required>
                {label}
            </FieldLabel>

            <input
                type="password"
                value={value}
                onChange={(e) =>
                    onChange(e.target.value)
                }
                autoComplete="new-password"
                className="
                    w-full rounded-lg
                    border border-gray-300
                    bg-white px-4 py-3
                    text-lg text-gray-800 outline-none
                    transition
                    focus:border-[rgb(67,133,45)]
                    focus:ring-2
                    focus:ring-[rgb(67,133,45)]/10
                "
            />
        </div>
    );
}

function FieldLabel({
    children,
    required = false,
}: {
    children: React.ReactNode;
    required?: boolean;
}) {
    return (
        <label
            className="
                mb-1.5 block
                text-base font-medium
                text-gray-400
            "
        >
            {children}

            {required && (
                <span className="ml-1 text-red-500">
                    *
                </span>
            )}
        </label>
    );
}

function SecurityBarcode({
    userId,
}: {
    userId: string;
}) {
    const bars = Array.from(
        { length: 28 },
        (_, index) => {
            const char =
                userId.charCodeAt(
                    index % userId.length
                );

            return {
                width:
                    ((char + index) % 3) + 1,
            };
        }
    );

    return (
        <div className="border-b border-[#D4CCBE] pb-4">

            {/* FEJLÉC */}
            <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex rounded-md bg-[#E0EED4] p-1.5 text-[rgb(67,133,45)]">
                    <LockClosedIcon className="h-5 w-5" />
                </span>

                <span
                    className="
                        text-base font-medium uppercase
                        tracking-wider text-[rgb(108,90,66)]
                    "
                >
                    Jelszó
                </span>
            </div>

            <div className="pl-10">

                <div className="mb-2 text-base text-gray-500">
                    A jelszó biztonsági okból nem jeleníthető meg.
                </div>

                {/* EGYENES VONALKÓD */}
                <div
                    className="
                        flex h-8 items-end
                        gap-[2px] opacity-40
                    "
                    aria-hidden="true"
                >
                    {bars.map((bar, index) => (
                        <span
                            key={index}
                            className="block bg-gray-700"
                            style={{
                                width: `${bar.width}px`,
                                height: "30px",
                            }}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

function FarmVerificationMark() {
    return (
        <div
            className="
                flex items-end justify-start
                pb-4
                sm:justify-end
            "
        >
            <div
                className="
                    flex items-center gap-2
                    rounded-lg
                    border-2 border-[#C4B49D]
                    bg-[#E0EED4]
                    px-3 py-2.5 shadow-sm
                "
            >
                <Image
                    src="/images/logo2.png"
                    alt="Héjja Ökofarm"
                    width={30}
                    height={30}
                    className="
                        h-[30px] w-[30px]
                        shrink-0 object-contain
                    "
                />

                <div>
                    <div
                        className="
                            text-sm font-bold
                            uppercase tracking-[0.12em]
                            text-[#3F6B31]
                        "
                    >
                        Héjja Ökofarm
                    </div>

                    <div
                        className="
                            mt-0.5 flex items-center gap-1
                            text-sm font-medium
                            uppercase tracking-[0.12em]
                            text-[rgb(67,133,45)]
                        "
                    >
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[rgb(67,133,45)] text-white">
                            <CheckIcon className="h-2.5 w-2.5" />
                        </span>
                        Hitelesítve
                    </div>
                </div>
            </div>
        </div>
    );
}

const SecurityPattern = memo(function SecurityPattern() {
    return (
        <svg
            className="
                pointer-events-none
                absolute inset-0
                z-0 h-full w-full
                text-[rgb(67,133,45)]
                opacity-[0.09]
            "
            style={{
                maskImage: ROSETTE_MASK,
                WebkitMaskImage: ROSETTE_MASK,
                maskComposite: "intersect",
                WebkitMaskComposite: "source-in",
            }}
            viewBox="0 0 1000 500"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden="true"
        >
            {Array.from({ length: 72 }).map(
                (_, index) => {
                    const y =
                        -10 + index * 7.3;

                    return (
                        <path
                            key={index}
                            d={`
                                M -20 ${y}
                                C -10 ${y - 5}, 0 ${y - 5}, 10 ${y}
                                S 30 ${y + 5}, 40 ${y}
                                S 60 ${y - 5}, 70 ${y}
                                S 90 ${y + 5}, 100 ${y}
                                S 120 ${y - 5}, 130 ${y}
                                S 150 ${y + 5}, 160 ${y}
                                S 180 ${y - 5}, 190 ${y}
                                S 210 ${y + 5}, 220 ${y}
                                S 240 ${y - 5}, 250 ${y}
                                S 270 ${y + 5}, 280 ${y}
                                S 300 ${y - 5}, 310 ${y}
                                S 330 ${y + 5}, 340 ${y}
                                S 360 ${y - 5}, 370 ${y}
                                S 390 ${y + 5}, 400 ${y}
                                S 420 ${y - 5}, 430 ${y}
                                S 450 ${y + 5}, 460 ${y}
                                S 480 ${y - 5}, 490 ${y}
                                S 510 ${y + 5}, 520 ${y}
                                S 540 ${y - 5}, 550 ${y}
                                S 570 ${y + 5}, 580 ${y}
                                S 600 ${y - 5}, 610 ${y}
                                S 630 ${y + 5}, 640 ${y}
                                S 660 ${y - 5}, 670 ${y}
                                S 690 ${y + 5}, 700 ${y}
                                S 720 ${y - 5}, 730 ${y}
                                S 750 ${y + 5}, 760 ${y}
                                S 780 ${y - 5}, 790 ${y}
                                S 810 ${y + 5}, 820 ${y}
                                S 840 ${y - 5}, 850 ${y}
                                S 870 ${y + 5}, 880 ${y}
                                S 900 ${y - 5}, 910 ${y}
                                S 930 ${y + 5}, 940 ${y}
                                S 960 ${y - 5}, 970 ${y}
                                S 990 ${y + 5}, 1020 ${y}
                            `}
                            stroke="currentColor"
                            strokeWidth="0.75"
                            strokeLinecap="round"
                        />
                    );
                }
            )}
        </svg>
    );
});

// Az oldalakról behúzódó guilloche-rozetták (a kártya overflow-hidden széle levágja a kilógó részt). A hullámminta a rozetták szélénél megáll (lásd SecurityPattern maszkja).
// A rozetta külső köre a szélesség 47,5%-a, ezért a letakart sugár: size * 0,475.
const ROSETTES = [
    { x: "0%", y: "58%", size: 280, petals: 18, petalRy: 30, rings: [20, 40, 60, 80, 95] },
    { x: "100%", y: "100%", size: 460, petals: 16, petalRy: 38, rings: [18, 38, 58, 78, 95] },
];

const ROSETTE_MASK = ROSETTES.map(
    ({ x, y, size }) =>
        `radial-gradient(circle ${size * 0.475}px at ${x} ${y}, transparent calc(${size * 0.475}px - 0.5px), #000 ${size * 0.475}px)`
).join(", ");

const GuillocheRosette = memo(function GuillocheRosette() {
    return (
        <>
            {ROSETTES.map(({ x, y, size, petals, petalRy, rings }, rosetteIndex) => (
                <svg
                    key={rosetteIndex}
                    className="
                        pointer-events-none
                        absolute z-0
                        text-[rgb(67,133,45)]
                        opacity-[0.12]
                    "
                    style={{
                        left: x,
                        top: y,
                        width: size,
                        height: size,
                        transform: "translate(-50%, -50%)",
                    }}
                    viewBox="-100 -100 200 200"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.6"
                    aria-hidden="true"
                >
                    {Array.from({ length: petals }).map((_, index) => (
                        <ellipse
                            key={index}
                            rx="90"
                            ry={petalRy}
                            transform={`rotate(${(index * 180) / petals})`}
                        />
                    ))}
                    {rings.map((radius) => (
                        <circle key={radius} r={radius} />
                    ))}
                    {/* Kitöltött közép: kisebb sziromsor és apró körök, ugyanazzal a vonallal. */}
                    {Array.from({ length: petals }).map((_, index) => (
                        <ellipse
                            key={index}
                            rx="46"
                            ry={petalRy * 0.4}
                            transform={`rotate(${(index * 180) / petals + 90 / petals})`}
                        />
                    ))}
                    {[5, 10, 28].map((radius) => (
                        <circle key={radius} r={radius} />
                    ))}
                </svg>
            ))}
        </>
    );
});
