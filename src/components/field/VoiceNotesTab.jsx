import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mic, Square, Play, Pause, Trash2, Loader2 } from "lucide-react";

export default function VoiceNotesTab({ notes, onNotesChange }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [currentRecording, setCurrentRecording] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("general");
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const [liveTranscript, setLiveTranscript] = useState("");

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        
        setCurrentRecording({
          audio_url: audioUrl,
          transcription: liveTranscript,
          timestamp: new Date().toISOString(),
          category: selectedCategory
        });
      };

      // Start Web Speech API for live transcription
      if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event) => {
          let transcript = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          setLiveTranscript(transcript);
        };

        recognitionRef.current = recognition;
        recognition.start();
      }

      mediaRecorder.start();
      setIsRecording(true);
      setLiveTranscript("");
    } catch (error) {
      console.error("Error starting recording:", error);
      alert("Could not access microphone");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      
      setIsRecording(false);
      setIsPaused(false);
    }
  };

  const saveRecording = async () => {
    if (currentRecording) {
      // The recording only exists in memory until it is stored as a file
      try {
        const blob = await (await fetch(currentRecording.audio_url)).blob();
        const file = new File([blob], "voice-note.webm", { type: "audio/webm" });
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        onNotesChange([...notes, { ...currentRecording, audio_url: file_url }]);
      } catch (error) {
        console.error("Error saving recording:", error);
        alert(`The recording could not be saved: ${error.message}`);
        return;
      }
      setCurrentRecording(null);
      setLiveTranscript("");
    }
  };

  const deleteNote = (index) => {
    onNotesChange(notes.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-6">
      {/* Recording Controls */}
      <Card className="p-6 bg-gradient-to-br from-purple-50 to-blue-50 border-2 border-purple-200">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">Voice Recording</h3>
            {isRecording && (
              <div className="flex items-center gap-2 text-red-600 animate-pulse">
                <div className="w-3 h-3 bg-red-600 rounded-full" />
                <span className="text-sm font-medium">Recording...</span>
              </div>
            )}
          </div>

          <Select
            value={selectedCategory}
            onValueChange={setSelectedCategory}
            disabled={isRecording}
          >
            <SelectTrigger className="bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="general">General Notes</SelectItem>
              <SelectItem value="hvac">HVAC Observations</SelectItem>
              <SelectItem value="lighting">Lighting Notes</SelectItem>
              <SelectItem value="envelope">Building Envelope</SelectItem>
              <SelectItem value="equipment">Equipment Details</SelectItem>
            </SelectContent>
          </Select>

          {liveTranscript && (
            <div className="p-3 bg-white border border-purple-200 rounded-lg">
              <p className="text-sm text-slate-700 italic">{liveTranscript}</p>
            </div>
          )}

          <div className="flex gap-3">
            {!isRecording ? (
              <Button
                onClick={startRecording}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                size="lg"
              >
                <Mic className="w-5 h-5 mr-2" />
                Start Recording
              </Button>
            ) : (
              <Button
                onClick={stopRecording}
                className="flex-1 bg-slate-600 hover:bg-slate-700 text-white"
                size="lg"
              >
                <Square className="w-5 h-5 mr-2" />
                Stop Recording
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Current Recording Preview */}
      {currentRecording && (
        <Card className="p-4 bg-blue-50 border-2 border-blue-300">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-slate-900">Review Recording</h4>
              <Button
                size="sm"
                onClick={saveRecording}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                Save Note
              </Button>
            </div>
            
            <audio src={currentRecording.audio_url} controls className="w-full" />
            
            {currentRecording.transcription && (
              <div className="p-3 bg-white rounded border border-blue-200">
                <p className="text-sm text-slate-700">{currentRecording.transcription}</p>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Saved Notes */}
      <div className="space-y-3">
        <h3 className="font-semibold text-slate-900">Saved Voice Notes ({notes.length})</h3>
        
        {notes.map((note, index) => (
          <Card key={index} className="p-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-700 rounded">
                    {note.category}
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(note.timestamp).toLocaleString()}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteNote(index)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>

              {note.audio_url && (
                <audio src={note.audio_url} controls className="w-full" />
              )}

              {note.transcription && (
                <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <p className="text-sm text-slate-700">{note.transcription}</p>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}