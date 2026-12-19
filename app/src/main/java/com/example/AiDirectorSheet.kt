package com.example

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val StageObsidian = Color(0xFF0A1020)
private val StageCard = Color(0xFF131C33)
private val StageCyan = Color(0xFF00E5FF)
private val StageMuted = Color(0xFF93A4C6)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AiDirectorSheet(
    uiState: AiDirectorUiState,
    stageContextJson: String,
    onAsk: (String, String) -> Unit,
    onApplyPreset: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var prompt by remember { mutableStateOf("") }

    val quickPrompts = listOf(
        "Rancang cue lampu & pyro untuk drop 16 saat" to "Rancang cue timeline lengkap 16 saat termasuk lampu beam kumpulan A/B/C, LED Flash, pyro, dan kamera take untuk pentas semasa.",
        "Optimumkan bunyi spatial stadium" to "Terangkan tetapan reverb, bass boost, treble, dan kedudukan speaker line-array terbaik untuk lokasi semasa supaya bunyi jauh dan dekat seimbang.",
        "Plot kamera konsert sinematik" to "Cadangkan susunan 5 sudut kamera (Wide, Cable Cam, Front Pit, Cinematic, Backstage) dan nilai Lens Fast serta FOV untuk rakaman video terbaik.",
        "Preset EDM Festival" to "Beri pelan pentas EDM Festival lengkap dengan LED berbuka, strobes, dan kabut."
    )

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = StageObsidian,
        contentColor = Color.White
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        imageVector = Icons.Default.AutoAwesome,
                        contentDescription = null,
                        tint = StageCyan,
                        modifier = Modifier.size(22.dp)
                    )
                    Column {
                        Text(
                            text = "AI Show Director",
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text(
                            text = "Mod Pemikiran Tinggi · Analisis Produksi Konsert",
                            fontSize = 11.sp,
                            color = StageMuted
                        )
                    }
                }
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("ai_director_close_button")
                ) {
                    Icon(Icons.Default.Close, contentDescription = "Close", tint = StageMuted)
                }
            }

            // Quick Prompt Chips
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                quickPrompts.forEach { (label, fullQ) ->
                    FilterChip(
                        selected = false,
                        onClick = {
                            prompt = fullQ
                            onAsk(fullQ, stageContextJson)
                        },
                        label = { Text(label, fontSize = 12.sp, color = Color.White) }
                    )
                }
            }

            // Live Thinking / Streaming Output Card
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = StageCard,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 120.dp, max = 300.dp)
                    .border(1.dp, StageCyan.copy(alpha = 0.28f), RoundedCornerShape(14.dp))
            ) {
                Column(
                    modifier = Modifier
                        .padding(14.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    when (uiState) {
                        AiDirectorUiState.Idle -> {
                            Text(
                                text = "Tanya apa sahaja tentang susunan pentas, koreografi lampu beam A/B/C, marker beat LED Flash, keselamatan pyro, sudut kamera atau akustik spatial.",
                                fontSize = 13.sp,
                                color = StageMuted
                            )
                        }
                        AiDirectorUiState.Thinking -> {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                CircularProgressIndicator(
                                    color = StageCyan,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "Sedang berfikir secara mendalam...",
                                    fontSize = 13.sp,
                                    color = StageCyan,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                        is AiDirectorUiState.Streaming -> {
                            Text(text = uiState.text, fontSize = 13.sp, color = Color.White, lineHeight = 19.sp)
                        }
                        is AiDirectorUiState.Success -> {
                            Text(text = uiState.text, fontSize = 13.sp, color = Color.White, lineHeight = 19.sp)
                        }
                        is AiDirectorUiState.Error -> {
                            Text(
                                text = uiState.message,
                                fontSize = 13.sp,
                                color = Color(0xFFFF8DA1)
                            )
                        }
                    }
                }
            }

            // Quick Stage Preset Actions directly from AI sheet
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = { onApplyPreset("{\"preset\":\"rock_arena\",\"crowdEnergy\":0.88,\"lightColor\":\"#FF3B30\"}") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF281924)),
                    modifier = Modifier.weight(1f).testTag("ai_apply_rock")
                ) { Text("Rock", fontSize = 12.sp, color = Color.White) }
                Button(
                    onClick = { onApplyPreset("{\"preset\":\"edm_festival\",\"crowdEnergy\":0.96,\"lightColor\":\"#00E5FF\"}") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0E293A)),
                    modifier = Modifier.weight(1f).testTag("ai_apply_edm")
                ) { Text("EDM", fontSize = 12.sp, color = Color.White) }
                Button(
                    onClick = { onApplyPreset("{\"preset\":\"acoustic_theater\",\"crowdEnergy\":0.4,\"lightColor\":\"#FFD28F\"}") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF2E2216)),
                    modifier = Modifier.weight(1f).testTag("ai_apply_acoustic")
                ) { Text("Acoustic", fontSize = 12.sp, color = Color.White) }
            }

            // Input Row
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    value = prompt,
                    onValueChange = { prompt = it },
                    placeholder = { Text("Tanya AI Show Director...", color = StageMuted, fontSize = 13.sp) },
                    singleLine = false,
                    maxLines = 3,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = StageCyan,
                        unfocusedBorderColor = StageMuted.copy(alpha = 0.4f),
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        cursorColor = StageCyan
                    ),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("ai_director_input")
                )
                IconButton(
                    onClick = {
                        if (prompt.isNotBlank()) {
                            onAsk(prompt, stageContextJson)
                            prompt = ""
                        }
                    },
                    modifier = Modifier
                        .background(StageCyan, RoundedCornerShape(12.dp))
                        .testTag("ai_director_send_button")
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Send,
                        contentDescription = "Send",
                        tint = StageObsidian
                    )
                }
            }
            Spacer(modifier = Modifier.height(4.dp))
        }
    }
}
