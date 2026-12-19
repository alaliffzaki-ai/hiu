package com.example

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeout

private const val TAG = "AiDirectorVM"
private const val THINKING_TIMEOUT_MS = 120_000L

sealed interface AiDirectorUiState {
    data object Idle : AiDirectorUiState
    data object Thinking : AiDirectorUiState
    data class Streaming(val text: String) : AiDirectorUiState
    data class Success(val text: String) : AiDirectorUiState
    data class Error(val message: String) : AiDirectorUiState
}

/**
 * AI Show Director ViewModel powered by Firebase AI Logic with gemini-4-carbon
 * and ThinkingLevel.HIGH (no maxOutputTokens set, per high-thinking configuration).
 */
class AiDirectorViewModel : ViewModel() {

    private val directorModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-carbon",
            generationConfig = generationConfig {
                thinkingConfig = thinkingConfig {
                    thinkingLevel = ThinkingLevel.HIGH
                }
            },
            systemInstruction = content {
                text(
                    "You are an expert Concert Stage Production Director, Lighting Designer, " +
                        "and Live Sound Engineer inside the Concert Stage 3D app. " +
                        "Answer in the user's language (Bahasa Melayu or English). " +
                        "Give practical, deeply reasoned advice on stage layouts, truss rigging, " +
                        "beam groups (A/B/C), CapCut timeline cues, beat-synced LED flash, pyro safety, " +
                        "camera blocking, and 3D spatial reverb/EQ. Keep formatting crisp and scannable."
                )
            }
        )
    }

    private val _uiState = MutableStateFlow<AiDirectorUiState>(AiDirectorUiState.Idle)
    val uiState: StateFlow<AiDirectorUiState> = _uiState.asStateFlow()

    fun askDirector(prompt: String, stageContextJson: String) {
        if (prompt.isBlank()) return
        viewModelScope.launch {
            _uiState.value = AiDirectorUiState.Thinking
            try {
                val fullPrompt = buildString {
                    if (stageContextJson.isNotBlank()) {
                        append("Current 3D Stage State:\n")
                        append(stageContextJson)
                        append("\n\n")
                    }
                    append("User Question:\n")
                    append(prompt.trim())
                }
                val accumulated = StringBuilder()
                withTimeout(THINKING_TIMEOUT_MS) {
                    directorModel.generateContentStream(fullPrompt).collect { chunk ->
                        val delta = chunk.text
                        if (!delta.isNullOrEmpty()) {
                            accumulated.append(delta)
                            _uiState.value = AiDirectorUiState.Streaming(accumulated.toString())
                        }
                    }
                }
                val result = accumulated.toString()
                if (result.isNotBlank()) {
                    _uiState.value = AiDirectorUiState.Success(result)
                } else {
                    _uiState.value = AiDirectorUiState.Error("Model returned an empty response.")
                }
            } catch (e: TimeoutCancellationException) {
                Log.e(TAG, "AI Show Director timed out", e)
                _uiState.value = AiDirectorUiState.Error("Permintaan tamat masa. Sila cuba semula.")
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.e(TAG, "AI Show Director failed", e)
                _uiState.value = AiDirectorUiState.Error(
                    e.localizedMessage ?: "Ralat menghubungi AI Show Director."
                )
            }
        }
    }

    fun reset() {
        _uiState.value = AiDirectorUiState.Idle
    }
}
