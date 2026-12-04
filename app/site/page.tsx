"use client";

import { useState, useEffect } from "react";
import { Plus, MapPin, ArrowRightLeft, Loader2 } from "lucide-react";
import {
  DaftarSiteTable,
  RelasiOperasionalTable,
} from "@/app/components/SiteTable";
import { AddSiteModal } from "./components/AddSiteModal";
import { AddRelationModal } from "./components/AddRelationModal";
import { useQueryClient } from "@tanstack/react-query";
import { siteKeys } from "@/hooks/service/site-api";
import { usePrivilege } from "@/hooks/usePrivilege";
import { useAuth } from "@/components/providers/auth-provider";
import { useRouter } from "next/navigation";

const tabs = [
  { label: "Daftar Pemasok & Pembangkit", icon: MapPin },
  { label: "Relasi Pemasok - Pembangkit", icon: ArrowRightLeft },
];

export default function SitePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(0);
  const [addSiteModalOpen, setAddSiteModalOpen] = useState(false);
  const [addRelationModalOpen, setAddRelationModalOpen] = useState(false);

  const { hasPrivilege } = usePrivilege();
  const { isLoading: isAuthLoading } = useAuth();

  const canRead = hasPrivilege("site_management", "READ");
  const canCreate = hasPrivilege("site_management", "CREATE");

  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [editingRelationId, setEditingRelationId] = useState<string | null>(
    null,
  );
  const queryClient = useQueryClient();

  const handleAddSiteSuccess = () => {
    queryClient.invalidateQueries({ queryKey: siteKeys.all });
  };

  const handleAddRelationSuccess = () => {
    queryClient.invalidateQueries({ queryKey: siteKeys.relations() });
  };

  const handleAddButtonClick = () => {
    if (activeTab === 0) {
      setAddSiteModalOpen(true);
      setEditingSiteId(null);
    } else if (activeTab === 1) {
      setAddRelationModalOpen(true);
      setEditingRelationId(null);
    }
  };

  const handleEditSite = (id: string) => {
    setEditingSiteId(id);
    setAddSiteModalOpen(true);
  };

  const handleEditRelation = (id: string) => {
    setEditingRelationId(id);
    setAddRelationModalOpen(true);
  };

  // Redirect if unauthorized
  useEffect(() => {
    if (!isAuthLoading && !canRead) {
      router.push("/landingpage");
    }
  }, [isAuthLoading, canRead, router]);

  if (isAuthLoading || !canRead) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <Loader2 className="animate-spin text-secondary" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500 mb-2 animate-fadeIn sm:gap-2 sm:text-sm">
        <span>Dashboard</span>
        <span className="text-gray-400">/</span>
        <span className="text-primary font-medium">Pemasok & Pembangkit</span>
      </div>

      {/* Header */}
      <div className="mb-6 md:mb-8 animate-fadeIn">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
          Pemasok & Pembangkit
        </h1>
        <p className="text-gray-600 mt-1 text-sm md:text-base">
          Kelola lokasi operasional beserta keterhubungan pemasok, pembangkit,
          dan transportir
        </p>
      </div>

      {/* Tab bar + Action buttons */}
      <div
        className="flex flex-col gap-2 border-b border-gray-200 mb-6 animate-fadeIn sm:flex-row sm:items-end sm:justify-between"
        style={{ animationDelay: "100ms" }}
      >
        <div className="flex max-w-full overflow-x-auto">
          {tabs.map((tab, idx) => {
            const Icon = tab.icon;
            const isActive = activeTab === idx;
            return (
              <button
                key={idx}
                onClick={() => setActiveTab(idx)}
                className={`relative flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium transition-all duration-200 cursor-pointer sm:px-4 ${
                  isActive
                    ? "text-primary"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <Icon size={16} />
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex max-w-full gap-2 overflow-x-auto pb-2 sm:mb-2 sm:pb-0">
          {canCreate && (
            <button
              onClick={handleAddButtonClick}
              className="flex shrink-0 items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-[#0d4a5c] transition-all duration-200 hover:shadow-md active:scale-95"
            >
              <Plus size={18} />
              {activeTab === 0 ? "Tambah" : "Tambah Relasi"}
            </button>
          )}
        </div>
      </div>

      {/* Tab Panels */}
      <div className="animate-fadeIn" style={{ animationDelay: "200ms" }}>
        {activeTab === 0 && (
          <DaftarSiteTable
            commodity={["LNG", "GAS PIPA"]}
            onEdit={handleEditSite}
            onDelete={(id) => console.log("Delete site", id)}
          />
        )}

        {activeTab === 1 && (
          <RelasiOperasionalTable
            commodity={["LNG", "GAS PIPA"]}
            onEdit={handleEditRelation}
            onDelete={(id) => console.log("Delete relasi", id)}
          />
        )}
      </div>

      {/* Modals */}
      <AddSiteModal
        open={addSiteModalOpen}
        onClose={() => {
          setAddSiteModalOpen(false);
          setEditingSiteId(null);
        }}
        onSuccess={handleAddSiteSuccess}
        editingId={editingSiteId}
      />

      <AddRelationModal
        open={addRelationModalOpen}
        onClose={() => {
          setAddRelationModalOpen(false);
          setEditingRelationId(null);
        }}
        onSuccess={handleAddRelationSuccess}
        editingId={editingRelationId}
      />

      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
