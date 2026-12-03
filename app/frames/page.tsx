"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Plus, X, Trash2 } from "lucide-react";

interface Customer {
  customer_id: string;
  name: string;
}

interface Design {
  design_id: string;
  design_name: string;
  version: number;
}

interface FrameSlot {
  slot_id: string;
  slot_number: number;
  customer_id: string;
  design_id: string;
  color_number: number;
  customers: {
    name: string;
  };
  designs: {
    design_name: string;
    version: number;
  };
}

interface Frame {
  frame_id: string;
  created_at: string;
  updated_at: string;
  frame_slots: FrameSlot[];
}

interface HistoryItem {
  history_id: string;
  action_type: string;
  details: string;
  created_at: string;
}

export default function FramesPage() {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [filteredFrames, setFilteredFrames] = useState<Frame[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "active" | "empty">("all");

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [designs, setDesigns] = useState<Design[]>([]);

  const [showNewFrameModal, setShowNewFrameModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedFrame, setSelectedFrame] = useState<Frame | null>(null);
  const [frameHistory, setFrameHistory] = useState<HistoryItem[]>([]);

  const [newFrameId, setNewFrameId] = useState("");
  const [newSlots, setNewSlots] = useState<Array<{
    customer_id: string;
    design_id: string;
    color_number: number;
  }>>([{ customer_id: "", design_id: "", color_number: 1 }]);

  const [showNewDesignModal, setShowNewDesignModal] = useState(false);
  const [newDesignName, setNewDesignName] = useState("");
  const [newDesignVersion, setNewDesignVersion] = useState(1);

  const [showAddSlotModal, setShowAddSlotModal] = useState(false);
  const [addSlotFrameId, setAddSlotFrameId] = useState("");
  const [newSlotCustomerId, setNewSlotCustomerId] = useState("");
  const [newSlotDesignId, setNewSlotDesignId] = useState("");
  const [newSlotColorNumber, setNewSlotColorNumber] = useState(1);

  useEffect(() => {
    fetchFrames();
    fetchCustomers();
    fetchDesigns();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [frames, searchQuery, filterType]);

  async function fetchFrames() {
    const { data, error } = await supabase
      .from("frames")
      .select(`
        *,
        frame_slots (
          *,
          customers (name),
          designs (design_name, version)
        )
      `)
      .order("frame_id");

    if (!error && data) {
      setFrames(data);
    }
  }

  async function fetchCustomers() {
    const { data } = await supabase
      .from("customers")
      .select("customer_id, name")
      .order("name");

    if (data) setCustomers(data);
  }

  async function fetchDesigns() {
    const { data } = await supabase
      .from("designs")
      .select("design_id, design_name, version")
      .order("design_name");

    if (data) setDesigns(data);
  }

  function applyFilters() {
    let filtered = [...frames];

    if (filterType === "active") {
      filtered = filtered.filter(f => f.frame_slots && f.frame_slots.length > 0);
    } else if (filterType === "empty") {
      filtered = filtered.filter(f => !f.frame_slots || f.frame_slots.length === 0);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(frame => {
        const frameIdMatch = frame.frame_id.toLowerCase().includes(query);
        const customerMatch = frame.frame_slots?.some(slot =>
          slot.customers.name.toLowerCase().includes(query)
        );
        const designMatch = frame.frame_slots?.some(slot =>
          slot.designs.design_name.toLowerCase().includes(query)
        );
        return frameIdMatch || customerMatch || designMatch;
      });
    }

    setFilteredFrames(filtered);
  }

  async function handleCreateFrame() {
    if (!newFrameId || newFrameId.length < 3) {
      alert("ဘောင်နံပါတ် 3 လုံးထည့်ပါ (ဥပမာ: 001)");
      return;
    }

    const validSlots = newSlots.filter(s => s.customer_id && s.design_id && s.color_number);
    if (validSlots.length === 0) {
      alert("အနည်းဆုံး ဒီဇိုင်းတစ်ခုထည့်ပါ");
      return;
    }

    try {
      const frameIdPadded = newFrameId.padStart(3, '0');

      const { error: frameError } = await supabase
        .from("frames")
        .insert([{ frame_id: frameIdPadded }]);

      if (frameError) {
        console.error("Frame insert error:", frameError);
        throw frameError;
      }

      const slotsToInsert = validSlots.map((slot, idx) => ({
        frame_id: frameIdPadded,
        slot_number: idx + 1,
        customer_id: slot.customer_id,
        design_id: slot.design_id,
        color_number: slot.color_number,
      }));

      const { error: slotsError } = await supabase
        .from("frame_slots")
        .insert(slotsToInsert);

      if (slotsError) {
        console.error("Slots insert error:", slotsError);
        throw slotsError;
      }

      await supabase.from("frame_history").insert([{
        frame_id: frameIdPadded,
        action_type: "created",
        details: `ဒီဇိုင်း ${validSlots.length} ခုဖြင့် ဘောင်အသစ်ဖန်တီးခဲ့သည်`,
      }]);

      await fetchFrames();
      setShowNewFrameModal(false);
      setNewFrameId("");
      setNewSlots([{ customer_id: "", design_id: "", color_number: 1 }]);
      alert("ဘောင်အသစ်ဖန်တီးပြီးပါပြီ! ✅");
    } catch (error: any) {
      console.error("Error creating frame:", error);
      alert(`ဘောင်ဖန်တီးမှု မအောင်မြင်ပါ: ${error.message || error.hint || 'Unknown error'}`);
    }
  }

  async function handleWashFrame(frameId: string) {
    if (!confirm(`⚠️ ဘောင် ${frameId} ကို ဆေးကြောမလား?\n\nဤဘောင်ရှိ ဒီဇိုင်းအားလုံးကို ဖယ်ရှားပါမည်။`)) {
      return;
    }

    try {
      const slotsCount = frames.find(f => f.frame_id === frameId)?.frame_slots?.length || 0;

      const { error } = await supabase
        .from("frame_slots")
        .delete()
        .eq("frame_id", frameId);

      if (error) throw error;

      await supabase.from("frame_history").insert([{
        frame_id: frameId,
        action_type: "washed",
        details: `ဘောင်ကို ဆေးကြောပြီး ဒီဇိုင်း ${slotsCount} ခုဖယ်ရှားခဲ့သည်`,
      }]);

      await fetchFrames();
      setShowDetailModal(false);
      alert("ဘောင်ဆေးကြောပြီးပါပြီ! ✅");
    } catch (error) {
      console.error("Error washing frame:", error);
      alert("ဘောင်ဆေးကြောမှု မအောင်မြင်ပါ");
    }
  }

  async function handleRemoveSlot(slotId: string, frameId: string) {
    if (!confirm("ဤ slot ကို ဖယ်ရှားမလား?")) return;

    try {
      const { error } = await supabase
        .from("frame_slots")
        .delete()
        .eq("slot_id", slotId);

      if (error) throw error;

      await supabase.from("frame_history").insert([{
        frame_id: frameId,
        action_type: "slot_removed",
        details: "Slot တစ်ခုဖယ်ရှားခဲ့သည်",
      }]);

      await fetchFrames();
      if (selectedFrame) {
        const updated = frames.find(f => f.frame_id === frameId);
        if (updated) setSelectedFrame(updated);
      }
    } catch (error) {
      console.error("Error removing slot:", error);
      alert("Slot ဖယ်ရှားမှု မအောင်မြင်ပါ");
    }
  }

  async function handleCreateDesign() {
    if (!newDesignName.trim()) {
      alert("ဒီဇိုင်းအမည်ထည့်ပါ");
      return;
    }

    try {
      const { data, error } = await supabase
        .from("designs")
        .insert([{
          design_name: newDesignName.trim(),
          version: newDesignVersion,
        }])
        .select()
        .single();

      if (error) {
        console.error("Design creation error:", error);
        throw error;
      }

      await fetchDesigns();
      setShowNewDesignModal(false);
      setNewDesignName("");
      setNewDesignVersion(1);
      alert("ဒီဇိုင်းအသစ်ဖန်တီးပြီးပါပြီ! ✅");
    } catch (error: any) {
      console.error("Error creating design:", error);
      alert(`ဒီဇိုင်းဖန်တီးမှု မအောင်မြင်ပါ: ${error.message || 'Unknown error'}`);
    }
  }

  async function handleAddSlotToFrame() {
    if (!newSlotCustomerId || !newSlotDesignId) {
      alert("ဖောက်သည်နှင့် ဒီဇိုင်းရွေးချယ်ပါ");
      return;
    }

    try {
      const frame = frames.find(f => f.frame_id === addSlotFrameId);
      const nextSlotNumber = (frame?.frame_slots?.length || 0) + 1;

      const { error } = await supabase
        .from("frame_slots")
        .insert([{
          frame_id: addSlotFrameId,
          slot_number: nextSlotNumber,
          customer_id: newSlotCustomerId,
          design_id: newSlotDesignId,
          color_number: newSlotColorNumber,
        }]);

      if (error) throw error;

      await supabase.from("frame_history").insert([{
        frame_id: addSlotFrameId,
        action_type: "slot_added",
        details: "Slot အသစ်ထည့်ခဲ့သည်",
      }]);

      await fetchFrames();
      setShowAddSlotModal(false);
      setAddSlotFrameId("");
      setNewSlotCustomerId("");
      setNewSlotDesignId("");
      setNewSlotColorNumber(1);

      // Refresh the detail view if it's open
      if (selectedFrame && selectedFrame.frame_id === addSlotFrameId) {
        const updated = frames.find(f => f.frame_id === addSlotFrameId);
        if (updated) setSelectedFrame(updated);
      }

      alert("Slot အသစ်ထည့်ပြီးပါပြီ! ✅");
    } catch (error: any) {
      console.error("Error adding slot:", error);
      alert(`Slot ထည့်မှု မအောင်မြင်ပါ: ${error.message || 'Unknown error'}`);
    }
  }

  function openAddSlotModal(frameId: string) {
    setAddSlotFrameId(frameId);
    setShowAddSlotModal(true);
  }

  async function openFrameDetail(frame: Frame) {
    setSelectedFrame(frame);

    const { data } = await supabase
      .from("frame_history")
      .select("*")
      .eq("frame_id", frame.frame_id)
      .order("created_at", { ascending: false });

    if (data) setFrameHistory(data);
    setShowDetailModal(true);
  }

  function addNewSlot() {
    setNewSlots([...newSlots, { customer_id: "", design_id: "", color_number: 1 }]);
  }

  function removeNewSlot(index: number) {
    setNewSlots(newSlots.filter((_, i) => i !== index));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">🖼️ ဘောင်စီမံခန့်ခွဲမှု</h1>
          <p className="text-gray-600 mt-1">ဘောင်များနှင့် ဒီဇိုင်းများကို စီမံခန့်ခွဲရန်</p>
        </div>
        <Button onClick={() => setShowNewFrameModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          ဘောင်အသစ်
        </Button>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <Input
              type="text"
              placeholder="ဘောင်နံပါတ်၊ ဖောက်သည်၊ သို့မဟုတ် ဒီဇိုင်းဖြင့် ရှာရန်..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-12 text-lg"
            />
          </div>
          <p className="text-sm text-gray-500 mb-4">💡 ဥပမာ: "001", "မဟာအကာရစ်", "လိုဂိုဒီဇိုင်း"</p>

          <div className="flex gap-2 flex-wrap">
            <Button
              variant={filterType === "all" ? "default" : "outline"}
              onClick={() => setFilterType("all")}
              size="sm"
            >
              အားလုံး
            </Button>
            <Button
              variant={filterType === "active" ? "default" : "outline"}
              onClick={() => setFilterType("active")}
              size="sm"
            >
              အသုံးပြုနေသော
            </Button>
            <Button
              variant={filterType === "empty" ? "default" : "outline"}
              onClick={() => setFilterType("empty")}
              size="sm"
            >
              ဗလာဘောင်များ
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredFrames.map((frame) => {
          const isActive = frame.frame_slots && frame.frame_slots.length > 0;
          const uniqueCustomers = [...new Set(frame.frame_slots?.map(s => s.customers.name) || [])];

          return (
            <Card
              key={frame.frame_id}
              className={`cursor-pointer transition-all hover:shadow-lg ${
                isActive ? "border-green-500 border-2" : "border-gray-300 bg-gray-50"
              }`}
              onClick={() => openFrameDetail(frame)}
            >
              <CardContent className="p-6">
                <div className="text-3xl font-bold text-gray-900 mb-2">
                  ဘောင် #{frame.frame_id}
                </div>
                <div className={`inline-block px-3 py-1 rounded-full text-xs font-semibold mb-4 ${
                  isActive ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-600"
                }`}>
                  {isActive ? `${frame.frame_slots.length} ဒီဇိုင်း` : "ဗလာ"}
                </div>
                <div className="min-h-[60px]">
                  {isActive ? (
                    <>
                      <p className="text-sm font-semibold text-blue-600 mb-1">
                        {uniqueCustomers.join(", ")}
                      </p>
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {frame.frame_slots.map((s, idx) => (
                          <span key={idx}>
                            {s.designs.design_name} v{s.designs.version} (C{s.color_number})
                            {idx < frame.frame_slots.length - 1 && ", "}
                          </span>
                        ))}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500">အသုံးပြုနိုင်ပါသည်</p>
                  )}
                </div>
                <Button className="w-full mt-4" variant={isActive ? "default" : "outline"}>
                  {isActive ? "အသေးစိတ်ကြည့်ရန်" : "+ ဒီဇိုင်းထည့်ရန်"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredFrames.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center text-gray-500">
            ဘောင်များ မတွေ့ပါ
          </CardContent>
        </Card>
      )}

      {/* New Frame Modal */}
      {showNewFrameModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6 border-b flex justify-between items-center">
              <h2 className="text-2xl font-bold">ဘောင်အသစ်ဖန်တီးရန်</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowNewFrameModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">ဘောင်နံပါတ် (001-999)</label>
                <Input
                  type="text"
                  maxLength={3}
                  placeholder="001"
                  value={newFrameId}
                  onChange={(e) => setNewFrameId(e.target.value.replace(/\D/g, ''))}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">ဒီဇိုင်းများ</label>
                {newSlots.map((slot, index) => (
                  <div key={index} className="border rounded-lg p-4 mb-3 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold">Slot {index + 1}</span>
                      {newSlots.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeNewSlot(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">ဖောက်သည်</label>
                      <select
                        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={slot.customer_id}
                        onChange={(e) => {
                          const updated = [...newSlots];
                          updated[index].customer_id = e.target.value;
                          setNewSlots(updated);
                        }}
                      >
                        <option value="">ရွေးချယ်ပါ</option>
                        {customers.map((c) => (
                          <option key={c.customer_id} value={c.customer_id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="block text-xs text-gray-600">ဒီဇိုင်း</label>
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => setShowNewDesignModal(true)}
                          className="h-auto p-0 text-xs text-blue-600"
                        >
                          + ဒီဇိုင်းအသစ်
                        </Button>
                      </div>
                      <select
                        className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={slot.design_id}
                        onChange={(e) => {
                          const updated = [...newSlots];
                          updated[index].design_id = e.target.value;
                          setNewSlots(updated);
                        }}
                      >
                        <option value="">ရွေးချယ်ပါ</option>
                        {designs.map((d) => (
                          <option key={d.design_id} value={d.design_id}>
                            {d.design_name} v{d.version}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">အရောင်နံပါတ်</label>
                      <Input
                        type="number"
                        min="1"
                        value={slot.color_number}
                        onChange={(e) => {
                          const updated = [...newSlots];
                          updated[index].color_number = parseInt(e.target.value) || 1;
                          setNewSlots(updated);
                        }}
                      />
                    </div>
                  </div>
                ))}
                <Button onClick={addNewSlot} variant="outline" className="w-full">
                  + Slot ထပ်ထည့်ရန်
                </Button>
              </div>

              <div className="flex gap-2 pt-4">
                <Button onClick={handleCreateFrame} className="flex-1">
                  ဖန်တီးရန်
                </Button>
                <Button variant="outline" onClick={() => setShowNewFrameModal(false)}>
                  ပယ်ဖျက်ရန်
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Frame Detail Modal */}
      {showDetailModal && selectedFrame && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-auto">
            <div className="p-6 border-b flex justify-between items-center">
              <h2 className="text-2xl font-bold">ဘောင် #{selectedFrame.frame_id}</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowDetailModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg flex justify-between text-sm text-gray-600">
                <div>
                  <strong>ဖန်တီးသည့်နေ့:</strong> {new Date(selectedFrame.created_at).toLocaleDateString()}
                </div>
                <div>
                  <strong>နောက်ဆုံးပြင်ဆင်:</strong> {new Date(selectedFrame.updated_at).toLocaleDateString()}
                </div>
              </div>

              {selectedFrame.frame_slots && selectedFrame.frame_slots.length > 0 ? (
                <>
                  {selectedFrame.frame_slots.map((slot) => (
                    <div key={slot.slot_id} className="border-2 border-gray-200 rounded-lg p-4">
                      <div className="flex justify-between items-center mb-3">
                        <span className="font-bold">SLOT {slot.slot_number}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveSlot(slot.slot_id, selectedFrame.frame_id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                      <div className="space-y-2 text-sm">
                        <p><strong>ဖောက်သည်:</strong> {slot.customers.name}</p>
                        <p><strong>ဒီဇိုင်း:</strong> {slot.designs.design_name} v{slot.designs.version}</p>
                        <p><strong>အရောင်:</strong> အရောင် {slot.color_number}</p>
                      </div>
                    </div>
                  ))}

                  <Button
                    onClick={() => openAddSlotModal(selectedFrame.frame_id)}
                    variant="outline"
                    className="w-full"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    + Slot အသစ်ထည့်ရန်
                  </Button>

                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={() => handleWashFrame(selectedFrame.frame_id)}
                  >
                    🧼 ဘောင်ဆေးကြောရန်
                  </Button>
                </>
              ) : (
                <div className="text-center py-8">
                  <p className="text-gray-500 mb-4">ဤဘောင်တွင် ဒီဇိုင်းများမရှိပါ</p>
                  <Button
                    onClick={() => openAddSlotModal(selectedFrame.frame_id)}
                    variant="default"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    + ဒီဇိုင်းထည့်ရန်
                  </Button>
                </div>
              )}

              {frameHistory.length > 0 && (
                <div className="pt-6 border-t">
                  <h3 className="font-bold mb-3">📋 မှတ်တမ်း</h3>
                  <div className="space-y-2">
                    {frameHistory.map((item) => (
                      <div key={item.history_id} className="bg-gray-50 p-3 rounded text-sm text-gray-600">
                        • {new Date(item.created_at).toLocaleDateString()} - {item.details}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Design Modal */}
      {showNewDesignModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="p-6 border-b flex justify-between items-center">
              <h2 className="text-xl font-bold">ဒီဇိုင်းအသစ်ဖန်တီးရန်</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowNewDesignModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">ဒီဇိုင်းအမည်</label>
                <Input
                  type="text"
                  placeholder="Logo Design"
                  value={newDesignName}
                  onChange={(e) => setNewDesignName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">ဗားရှင်း</label>
                <Input
                  type="number"
                  min="1"
                  value={newDesignVersion}
                  onChange={(e) => setNewDesignVersion(parseInt(e.target.value) || 1)}
                />
              </div>
              <div className="flex gap-2 pt-4">
                <Button onClick={handleCreateDesign} className="flex-1">
                  ဖန်တီးရန်
                </Button>
                <Button variant="outline" onClick={() => setShowNewDesignModal(false)}>
                  ပယ်ဖျက်ရန်
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Slot Modal */}
      {showAddSlotModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full">
            <div className="p-6 border-b flex justify-between items-center">
              <h2 className="text-xl font-bold">Slot အသစ်ထည့်ရန်</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowAddSlotModal(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">ဖောက်သည်</label>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newSlotCustomerId}
                  onChange={(e) => setNewSlotCustomerId(e.target.value)}
                >
                  <option value="">ရွေးချယ်ပါ</option>
                  {customers.map((c) => (
                    <option key={c.customer_id} value={c.customer_id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium">ဒီဇိုင်း</label>
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => setShowNewDesignModal(true)}
                    className="h-auto p-0 text-xs text-blue-600"
                  >
                    + ဒီဇိုင်းအသစ်
                  </Button>
                </div>
                <select
                  className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={newSlotDesignId}
                  onChange={(e) => setNewSlotDesignId(e.target.value)}
                >
                  <option value="">ရွေးချယ်ပါ</option>
                  {designs.map((d) => (
                    <option key={d.design_id} value={d.design_id}>
                      {d.design_name} v{d.version}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">အရောင်နံပါတ်</label>
                <Input
                  type="number"
                  min="1"
                  value={newSlotColorNumber}
                  onChange={(e) => setNewSlotColorNumber(parseInt(e.target.value) || 1)}
                />
              </div>
              <div className="flex gap-2 pt-4">
                <Button onClick={handleAddSlotToFrame} className="flex-1">
                  ထည့်ရန်
                </Button>
                <Button variant="outline" onClick={() => setShowAddSlotModal(false)}>
                  ပယ်ဖျက်ရန်
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
